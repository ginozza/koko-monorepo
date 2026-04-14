import React from "react";
import { reportClientError } from "@/lib/clientTelemetry";

type LiveMentoringErrorBoundaryProps = {
  children: React.ReactNode;
};

type LiveMentoringErrorBoundaryState = {
  hasError: boolean;
  errorId: string;
};

export default class LiveMentoringErrorBoundary extends React.Component<
  LiveMentoringErrorBoundaryProps,
  LiveMentoringErrorBoundaryState
> {
  public state: LiveMentoringErrorBoundaryState = {
    hasError: false,
    errorId: "",
  };

  public static getDerivedStateFromError(): LiveMentoringErrorBoundaryState {
    return {
      hasError: true,
      errorId: new Date().toISOString(),
    };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo) {
    void reportClientError({
      source: "react_error_boundary",
      message: error.message || "Live Mentoring render failure",
      stack: error.stack,
      componentStack: info.componentStack,
      route: "/live/monitorias",
    });
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorId: "" });
    window.location.reload();
  };

  private handleGoToDashboard = () => {
    window.location.assign("/dashboard");
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="min-h-screen bg-[#090b10] text-white px-6 py-16">
        <section className="mx-auto max-w-2xl rounded-2xl border border-white/15 bg-white/5 p-8 shadow-[0_20px_80px_-40px_rgba(240,210,120,0.55)]">
          <p className="text-xs uppercase tracking-[0.3em] text-amber-200/80">Monitorias en recuperacion</p>
          <h1 className="mt-3 text-2xl font-semibold text-white">No pudimos cargar la sala en este momento</h1>
          <p className="mt-4 text-sm text-slate-200/90">
            Ocurrio un error inesperado y registramos el evento para revision tecnica. Puedes reintentar ahora o volver al dashboard.
          </p>
          <p className="mt-2 text-xs text-slate-300/80">ID del evento: {this.state.errorId}</p>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={this.handleRetry}
              className="rounded-md border border-amber-300/70 bg-amber-300/10 px-4 py-2 text-sm font-medium text-amber-100 transition hover:bg-amber-300/20"
            >
              Reintentar monitoria
            </button>
            <button
              type="button"
              onClick={this.handleGoToDashboard}
              className="rounded-md border border-slate-300/40 bg-slate-400/10 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-slate-400/20"
            >
              Volver al dashboard
            </button>
          </div>
        </section>
      </main>
    );
  }
}
