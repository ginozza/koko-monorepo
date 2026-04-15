import React from "react";
import { reportClientError } from "@/lib/clientTelemetry";

type CourseWorkspaceErrorBoundaryProps = {
  children: React.ReactNode;
};

type CourseWorkspaceErrorBoundaryState = {
  hasError: boolean;
  errorId: string;
};

export default class CourseWorkspaceErrorBoundary extends React.Component<
  CourseWorkspaceErrorBoundaryProps,
  CourseWorkspaceErrorBoundaryState
> {
  public state: CourseWorkspaceErrorBoundaryState = {
    hasError: false,
    errorId: "",
  };

  public static getDerivedStateFromError(): CourseWorkspaceErrorBoundaryState {
    return {
      hasError: true,
      errorId: new Date().toISOString(),
    };
  }

  public componentDidCatch(error: Error, info: React.ErrorInfo) {
    void reportClientError({
      source: "react_error_boundary",
      message: error.message || "Course workspace render failure",
      stack: error.stack,
      componentStack: info.componentStack,
      route: "/courses/:courseID",
    });
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorId: "" });
    window.location.reload();
  };

  private handleGoBack = () => {
    window.location.assign("/courses");
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="min-h-screen bg-[#090b10] px-6 py-16 text-white">
        <section className="mx-auto max-w-2xl rounded-2xl border border-white/15 bg-white/5 p-8 shadow-[0_20px_80px_-40px_rgba(140,180,255,0.5)]">
          <p className="text-xs uppercase tracking-[0.3em] text-sky-200/80">Workspace en recuperacion</p>
          <h1 className="mt-3 text-2xl font-semibold text-white">No pudimos restaurar el curso tras refrescar</h1>
          <p className="mt-4 text-sm text-slate-200/90">
            Registramos este error para revision tecnica. Puedes reintentar la carga del workspace o volver al catalogo de cursos.
          </p>
          <p className="mt-2 text-xs text-slate-300/80">ID del evento: {this.state.errorId}</p>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={this.handleRetry}
              className="rounded-md border border-sky-300/70 bg-sky-300/10 px-4 py-2 text-sm font-medium text-sky-100 transition hover:bg-sky-300/20"
            >
              Reintentar workspace
            </button>
            <button
              type="button"
              onClick={this.handleGoBack}
              className="rounded-md border border-slate-300/40 bg-slate-400/10 px-4 py-2 text-sm font-medium text-slate-100 transition hover:bg-slate-400/20"
            >
              Volver a cursos
            </button>
          </div>
        </section>
      </main>
    );
  }
}
