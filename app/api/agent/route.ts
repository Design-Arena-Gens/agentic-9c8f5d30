import { NextRequest } from "next/server";
import OpenAI from "openai";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const goal: string = (body?.goal ?? "").toString();
    if (!goal.trim()) {
      return new Response("Missing goal", { status: 400 });
    }

    if (!process.env.OPENAI_API_KEY) {
      return new Response("Missing OPENAI_API_KEY", { status: 500 });
    }

    const steps: { role: "system" | "user" | "assistant" | "tool"; content: string }[] = [];

    const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

    const result = await runAgent({ client, goal, maxDepth: 8, steps });

    return Response.json({ final: true, steps: result.steps });
  } catch (err: any) {
    return new Response(err?.message || "Server error", { status: 500 });
  }
}

async function runAgent(params: {
  client: OpenAI;
  goal: string;
  maxDepth: number;
  steps: { role: "system" | "user" | "assistant" | "tool"; content: string }[];
}): Promise<{ steps: { role: "system" | "user" | "assistant" | "tool"; content: string }[] }> {
  const { client, goal } = params;
  let { maxDepth, steps } = params;

  const system = `You are a self-calling autonomous agent. You can call the tool \"self_call\" to continue thinking and planning recursively. Use it to break down complex goals into smaller steps. Always stop recursion when you have a clear, concise final answer or when no further calls are beneficial. Preserve and summarize relevant memory to keep the context small. Keep outputs crisp.`;

  const tools: OpenAI.Chat.Completions.ChatCompletionTool[] = [
    {
      type: "function",
      function: {
        name: "self_call",
        description: "Recursively call the agent with updated memory to continue reasoning.",
        parameters: {
          type: "object",
          properties: {
            updated_context: {
              type: "string",
              description: "Short running summary/memory including decisions, facts, and next focus.",
            },
            next_instruction: {
              type: "string",
              description: "What you want to think/do next in the next self-call.",
            }
          },
          required: ["updated_context", "next_instruction"],
          additionalProperties: false,
        },
      },
    },
  ];

  let depth = 0;
  let memorySummary = "";

  while (depth < maxDepth) {
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      { role: "system", content: system },
      { role: "user", content: `GOAL: ${goal}\nMEMORY: ${memorySummary || "(empty)"}\nDepth remaining: ${maxDepth - depth}` },
    ];

    const completion = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages,
      temperature: 0.3,
      tools,
      tool_choice: "auto",
    });

    const choice = completion.choices[0];
    const msg = choice.message;

    if (!msg) {
      steps.push({ role: "assistant", content: "No response." });
      break;
    }

    if (msg.content) {
      steps.push({ role: "assistant", content: typeof msg.content === 'string' ? msg.content : JSON.stringify(msg.content) });
    }

    const toolCall = (msg.tool_calls && msg.tool_calls[0]) || null;
    if (!toolCall) {
      // Model chose to answer directly; stop.
      break;
    }

    if (toolCall.type === "function" && toolCall.function?.name === "self_call") {
      const argsRaw = toolCall.function.arguments || "{}";
      let args: { updated_context?: string; next_instruction?: string } = {};
      try {
        args = JSON.parse(argsRaw);
      } catch {}

      const updated_context = (args.updated_context || "").toString();
      const next_instruction = (args.next_instruction || "").toString();

      const toolNote = `SELF_CALL invoked.\nUpdated context: ${updated_context}\nNext instruction: ${next_instruction}`;
      steps.push({ role: "tool", content: toolNote });

      // Update memory and continue loop (self-call)
      memorySummary = updated_context;
      depth += 1;
      continue;
    } else {
      // Unknown tool -> stop
      steps.push({ role: "tool", content: "Unknown tool request. Halting." });
      break;
    }
  }

  if (depth >= maxDepth) {
    steps.push({ role: "assistant", content: "Maximum depth reached. Provide best-possible final summary now." });
  }

  // One more finalization pass to get the final concise answer
  const finalMessages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
    { role: "system", content: "Provide a concise final answer to the goal using your memory. Bullet points are acceptable. Avoid restating your chain-of-thought." },
    { role: "user", content: `GOAL: ${goal}` },
  ];
  const finalCompletion = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    messages: finalMessages,
    temperature: 0.3,
  });

  const finalMsg = finalCompletion.choices[0]?.message?.content || "(No final answer)";
  steps.push({ role: "assistant", content: finalMsg });

  return { steps };
}
