"use client";

import { useState } from "react";

type AgentStep = {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
};

type AgentResponse = {
  final: boolean;
  steps: AgentStep[];
};

export default function HomePage() {
  const [goal, setGoal] = useState("");
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<AgentResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function runAgent(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResponse(null);

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal }),
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || "Request failed");
      }
      const json = (await res.json()) as AgentResponse;
      setResponse(json);
    } catch (err: any) {
      setError(err?.message ?? "Unknown error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <h1 style={{ fontSize: 32, fontWeight: 800, margin: 0 }}>Self-Calling AI Agent</h1>
      <p style={{ opacity: 0.8, marginTop: 8 }}>
        Provide a goal. The agent can recursively call itself to plan and execute steps.
      </p>

      <form onSubmit={runAgent} style={{ marginTop: 24, display: 'flex', gap: 12 }}>
        <input
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="e.g. Research Rust vs Go for web services and summarize"
          style={{
            flex: 1,
            padding: '12px 14px',
            borderRadius: 10,
            border: '1px solid #2b3a55',
            background: '#0f162e',
            color: '#e6edf3',
            outline: 'none'
          }}
        />
        <button
          type="submit"
          disabled={loading || !goal.trim()}
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            border: '1px solid #2b3a55',
            background: loading ? '#1b2442' : '#24325f',
            color: '#e6edf3',
            cursor: loading ? 'not-allowed' : 'pointer',
            fontWeight: 600
          }}
        >
          {loading ? 'Running?' : 'Run Agent'}
        </button>
      </form>

      {error && (
        <div style={{ marginTop: 16, color: '#ff7b72' }}>{error}</div>
      )}

      {response && (
        <div style={{ marginTop: 24 }}>
          <h2 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>Trace</h2>
          <div style={{
            display: 'grid',
            gap: 8,
            background: '#0f162e',
            border: '1px solid #2b3a55',
            borderRadius: 10,
            padding: 12
          }}>
            {response.steps.map((s, i) => (
              <div key={i} style={{
                padding: 10,
                borderRadius: 8,
                background: s.role === 'tool' ? '#0c1a2e' : '#0b142b',
                border: '1px solid #203051'
              }}>
                <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 4 }}>{s.role.toUpperCase()}</div>
                <div style={{ whiteSpace: 'pre-wrap' }}>{s.content}</div>
              </div>
            ))}
          </div>

          <div style={{ marginTop: 16, opacity: 0.9 }}>
            <strong>Status:</strong> {response.final ? 'Final answer produced' : 'Incomplete'}
          </div>
        </div>
      )}

      <footer style={{ opacity: 0.6, marginTop: 40, fontSize: 12 }}>
        Ensure the environment has <code>OPENAI_API_KEY</code> configured for the API to run.
      </footer>
    </div>
  );
}
