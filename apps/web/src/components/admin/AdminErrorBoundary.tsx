import React from "react";
import { reportClientError } from "@/lib/clientTelemetry";

type Props = { children: React.ReactNode };
type State = { hasError: boolean; errorId: string };

export class AdminErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, errorId: "" };

  static getDerivedStateFromError(): State {
    return { hasError: true, errorId: new Date().toISOString() };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    void reportClientError({
      source: "react_error_boundary",
      message: error.message || "Admin panel render failure",
      stack: error.stack,
      componentStack: info.componentStack,
      route: "/admin",
    });
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
        <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-8 max-w-lg">
          <p className="text-xs uppercase tracking-[0.3em] text-destructive/70 mb-3">
            Panel administrativo
          </p>
          <h2 className="text-xl font-semibold text-foreground mb-2">
            Error inesperado en el panel
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            Se ha registrado el evento para revisión técnica. Podés reintentar o volver al inicio.
          </p>
          <p className="text-xs text-muted-foreground/60 mb-4">
            ID: {this.state.errorId}
          </p>
          <div className="flex gap-3 justify-center">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={() => window.location.assign("/")}
              className="rounded-md border border-border bg-background px-4 py-2 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              Ir al inicio
            </button>
          </div>
        </div>
      </div>
    );
  }
}
