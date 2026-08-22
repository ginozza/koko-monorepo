import { Component, ReactNode } from "react";
import { Button } from "@/components/ui/button";

type Props = { children: ReactNode; fallback?: ReactNode };
type State = { error: Error | null; errorInfo: string };

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null, errorInfo: "" };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    // Si el error es de un chunk de Vite que ya no existe por un nuevo despliegue en prod,
    // forzamos una recarga silenciosa para cargar el nuevo index.html
    if (
      error.message.includes("dynamically imported module") ||
      error.message.includes("Failed to fetch dynamically imported module") ||
      error.message.includes("importing a module")
    ) {
      window.location.reload();
      return;
    }

    const errorInfo = `${error.name}: ${error.message}\n\nStack:\n${error.stack || "(no stack)"}\n\nComponent Stack:\n${info.componentStack}`;
    this.setState({ errorInfo });
    console.error("[AppErrorBoundary]", error, info.componentStack);

    // Send to server for remote debugging
    try {
      fetch("/api/telemetry/client-errors", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          error: error.message,
          stack: error.stack,
          componentStack: info.componentStack,
          location: window.location.href,
          timestamp: new Date().toISOString(),
        }),
      }).catch(() => {});
    } catch { /* intentionally empty */ }
  }

  render() {
    if (this.state.error) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="min-h-screen flex items-center justify-center bg-parchment">
          <div className="text-center max-w-lg p-8">
            <h1 className="text-2xl font-bold text-destructive mb-4">
              Error: {this.state.error.message}
            </h1>
            <pre className="text-left text-xs text-muted-foreground mb-6 bg-background/50 p-4 rounded-lg max-h-96 overflow-auto whitespace-pre-wrap">
              {this.state.errorInfo || this.state.error.stack || "No details available"}
            </pre>
            <Button onClick={() => window.location.reload()}>
              Recargar
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
