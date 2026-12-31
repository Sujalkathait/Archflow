import { Component, type ReactNode } from "react";

/** Last-resort boundary: a render crash shows a recoverable screen instead
 *  of a blank canvas. Saved diagrams live on the server and are unaffected. */
export class ErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  override state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error) {
    console.error("ArchFlow crashed:", error);
  }

  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        style={{
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          padding: 24,
          textAlign: "center",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
          background: "var(--bg, #f5f5f4)",
          color: "var(--text, #1c1917)",
        }}
      >
        <p style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>
          ArchFlow hit a snag
        </p>
        <p style={{ fontSize: 15, lineHeight: 1.5, maxWidth: 420, margin: 0, opacity: 0.75 }}>
          Something went wrong while drawing the canvas. Your saved diagrams
          are safe — reload to continue. Unsaved edits on this screen may be lost.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{
            minHeight: 48,
            padding: "0 22px",
            borderRadius: 12,
            border: "none",
            background: "#0f766e",
            color: "#ffffff",
            fontSize: 15,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Reload ArchFlow
        </button>
      </div>
    );
  }
}
