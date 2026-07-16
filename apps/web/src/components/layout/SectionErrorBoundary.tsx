import React from "react";
import { reportClientError } from "@/lib/clientTelemetry";

type Props = {
  children: React.ReactNode;
  name: string;
  route: string;
  fallback?: React.ReactNode;
};

type State = { hasError: boolean; errorId: string };

export class SectionErrorBoundary extends React.Component<Props, State> {
  state: State = { hasError: false, errorId: "" };

  static getDerivedStateFromError(): State {
    return { hasError: true, errorId: new Date().toISOString() };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    void reportClientError({
      source: "react_error_boundary",
      message: error.message || `${this.props.name} render failure`,
      stack: error.stack,
      componentStack: info.componentStack,
      route: this.props.route,
    });
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    if (this.props.fallback) return this.props.fallback;

    return (
      <div className="flex items-center justify-center min-h-[50vh] px-6 py-16">
        <div className="rounded-xl border border-border bg-card p-8 max-w-md text-center shadow-lg">
          <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground mb-3">
            {this.props.name}
          </p>
          <h2 className="text-xl font-semibold text-foreground mb-2">
            Algo salió mal
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            Registramos este error para revisión. Recargá la página para intentar de nuevo.
          </p>
          <p className="text-xs text-muted-foreground/50 mb-4">
            ID: {this.state.errorId}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-md bg-primary px-6 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
          >
            Recargar página
          </button>
        </div>
      </div>
    );
  }
}
