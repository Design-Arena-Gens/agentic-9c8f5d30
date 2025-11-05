export const metadata = {
  title: "Self-Calling AI Agent",
  description: "An AI agent that can call itself recursively to complete goals.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{
        margin: 0,
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, Noto Sans, "Apple Color Emoji", "Segoe UI Emoji"',
        background: '#0b1020',
        color: '#e6edf3'
      }}>
        <div style={{ maxWidth: 900, margin: '0 auto', padding: '32px 16px' }}>
          {children}
        </div>
      </body>
    </html>
  );
}
