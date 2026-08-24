import { useEffect, useState } from "react";
import { csrfHeaders } from "@/lib/csrf";
import { Link, useNavigate } from "react-router-dom";

import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { ClipboardCheck, FileWarning, ShieldAlert, Video } from "lucide-react";

type SessionUser = {
  role?: string;
};

const API_URL = "/api";

const reportDeniedAccess = async (reason: string) => {
  try {
    await fetch(`${API_URL}/telemetry/access-attempts`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...csrfHeaders() },
      body: JSON.stringify({
        target: "/monitor/dashboard",
        outcome: "denied",
        source: "web_monitor_dashboard_guard",
        reason,
      }),
    });
  } catch {
    // Silent telemetry failure.
  }
};

const MonitorDashboard = () => {
  const navigate = useNavigate();
  const [allowed, setAllowed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkMonitorAccess = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          navigate("/login", { replace: true });
          return;
        }

        const payload = (await response.json()) as SessionUser;
        const isMonitor = payload.role === "instructor" || payload.role === "admin";

        if (!isMonitor) {
          await reportDeniedAccess(`learner_blocked:${payload.role || "unknown"}`);
          navigate("/dashboard", { replace: true });
          return;
        }

        setAllowed(true);
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setLoading(false);
      }
    };

    void checkMonitorAccess();
  }, [navigate]);

  if (loading) {
    return <MonitorDashboardSkeleton />;
  }

  if (!allowed) {
    return null;
  }

  return (
    <div className="flex-1 bg-background">
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-8">
        <section className="rounded-2xl border border-border/30 bg-background/35 p-6">
          <p className="mb-2 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            <ShieldAlert className="h-3.5 w-3.5" /> Operacion monitor
          </p>
          <h1 className="text-3xl font-bold leading-tight text-foreground md:text-4xl">
            Panel de revision y acompanamiento academico.
          </h1>
          <p className="mt-3 max-w-2xl text-sm text-muted-foreground">
            Gestiona reportes, sesiones en vivo y moderacion de contenido desde un flujo dedicado para monitores.
          </p>
        </section>

        <section className="grid gap-5 lg:grid-cols-12">
          <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
            <h2 className="mb-3 inline-flex items-center gap-2 text-lg font-bold text-foreground">
              <Video className="h-4 w-4 text-primary" /> Sesiones
            </h2>
            <p className="text-sm text-muted-foreground">
              Entra a monitorias para audio, video y seguimiento de participantes.
            </p>
            <Button asChild className="mt-4 w-full">
              <Link to="/live/monitorias">Abrir monitorias</Link>
            </Button>
          </article>

          <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
            <h2 className="mb-3 inline-flex items-center gap-2 text-lg font-bold text-foreground">
              <ClipboardCheck className="h-4 w-4 text-primary" /> Contenido
            </h2>
            <p className="text-sm text-muted-foreground">
              Revisa y propone ajustes a rutas, lecciones y actividades guiadas.
            </p>
            <Button asChild variant="secondary" className="mt-4 w-full">
              <Link to="/instructor/content">Gestionar contenido</Link>
            </Button>
          </article>
          
          <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
            <h2 className="mb-3 inline-flex items-center gap-2 text-lg font-bold text-foreground">
              <Video className="h-4 w-4 text-primary" /> Medios
            </h2>
            <p className="text-sm text-muted-foreground">
              Sube imágenes o genera diagramas con Python y guárdalos en MinIO.
            </p>
            <Button asChild variant="secondary" className="mt-4 w-full">
              <Link to="/instructor/media">Generar Gráficos</Link>
            </Button>
          </article>

          <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-3">
            <h2 className="mb-3 inline-flex items-center gap-2 text-lg font-bold text-foreground">
              <FileWarning className="h-4 w-4 text-primary" /> Moderacion
            </h2>
            <p className="text-sm text-muted-foreground">
              Gestiona reportes y tickets de comunidad desde el flujo de moderacion.
            </p>
            <Button variant="outline" className="mt-4 w-full" onClick={() => navigate("/community")}>
              Abrir moderacion
            </Button>
          </article>
        </section>
      </main>
    </div>
  );
};

const MonitorDashboardSkeleton = () => {
  return (
    <div className="flex-1 bg-background">
      <main className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-7">
            <Skeleton className="mb-4 h-7 w-48 rounded-md" />
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div key={index} className="rounded-xl bg-background/50 px-3 py-3">
                  <Skeleton className="mb-2 h-4 w-5/6 rounded-md" />
                  <Skeleton className="h-3 w-1/3 rounded-md" />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-5">
            <Skeleton className="mb-4 h-7 w-40 rounded-md" />
            <div className="space-y-3">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="rounded-xl bg-background/50 p-3">
                  <Skeleton className="mb-2 h-4 w-3/4 rounded-md" />
                  <Skeleton className="h-3 w-1/2 rounded-md" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

export default MonitorDashboard;
