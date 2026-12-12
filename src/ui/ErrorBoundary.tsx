import { Component, type ErrorInfo, type ReactNode } from "react";
import { clearGame } from "../game/storage";

// If anything in the app throws while rendering, show what happened and a way back instead of a blank black screen.
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) { console.error("Alien Arena crashed:", error, info.componentStack); }
  private reload = () => location.reload();
  private resetAndReload = () => { clearGame().catch(() => undefined).finally(() => location.reload()); };
  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return <main className="crash-screen" role="alert">
      <h1>Something went wrong</h1>
      <p>The game hit an error and stopped. Reloading usually fixes it. If it keeps happening, clear the saved match and reload.</p>
      <pre>{error.message}</pre>
      <div className="crash-actions">
        <button type="button" className="button button-primary" onClick={this.reload}>RELOAD</button>
        <button type="button" className="button button-quiet" onClick={this.resetAndReload}>CLEAR SAVED MATCH & RELOAD</button>
      </div>
    </main>;
  }
}
