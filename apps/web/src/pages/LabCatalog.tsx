import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Clock3, FolderOpen, GitBranch, LibraryBig, LockKeyhole, MemoryStick, Radio, Unlock, UsersRound } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { csrfHeaders } from "@/lib/csrf";
import { formatLabDifficulty, formatLabTopic, hoursUntil } from "@/components/lab/labPresentation";

interface Challenge {
  id: string;
  title: string;
  topic: string;
  difficulty: string;
  summary: string;
  unlocked: boolean;
}

interface LabStatus {
  challenges: Challenge[];
  can_unlock: boolean;
  next_unlock?: string;
  daily_limit?: number;
  unlocks_remaining?: number;
}

type TopicMeta = {
  title: string;
  description: string;
  icon: typeof GitBranch;
};

const topicMeta: Record<string, TopicMeta> = {
  pipes: {
    title: "Procesos y tuberías",
    description: "fork, pipe, dup2, exec y comunicación entre procesos.",
    icon: GitBranch,
  },
  signals: {
    title: "Señales y sincronización",
    description: "Señales, coordinación y control de ejecución.",
    icon: Radio,
  },
  shared_memory: {
    title: "Memoria compartida",
    description: "Segmentos compartidos, semáforos y exclusión mutua.",
    icon: MemoryStick,
  },
  threads: {
    title: "Hilos y concurrencia",
    description: "Mutex, condiciones, deadlocks y patrones concurrentes.",
    icon: UsersRound,
  },
  "gestión de procesos": {
    title: "Gestión de procesos",
    description: "Estados, planificación y coordinación de procesos.",
    icon: GitBranch,
  },
};

const getTopicMeta = (topic: string): TopicMeta => {
  const normalized = topic.trim().toLocaleLowerCase("es-CO");
  return topicMeta[normalized] ?? {
    title: formatLabTopic(topic),
    description: "Parciales organizados para esta unidad temática.",
    icon: LibraryBig,
  };
};

const LabCatalog = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<LabStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [activeTopic, setActiveTopic] = useState<string | null>(null);

  useEffect(() => {
    fetchCatalog();
  }, []);

  const fetchCatalog = async () => {
    try {
      const res = await fetch("/api/lab/catalog", { credentials: "include" });
      if (!res.ok) throw new Error("fetch failed");
      const data = await res.json();
      setStatus(data);
    } catch (err) {
      console.error(err);
      setLoadError(true);
      toast.error("Error", {
        description: "No se pudo cargar el catálogo de laboratorio.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleUnlock = async (id: string, alreadyUnlocked: boolean) => {
    if (!alreadyUnlocked && status && !status.can_unlock) {
      const isPro = user?.plan === "pro";
      toast.error(isPro ? "Cupo diario alcanzado" : "Temporizador activo", {
        description: isPro
          ? "Ya desbloqueaste los 10 parciales disponibles hoy. El cupo se renueva a medianoche."
          : "Debes esperar 24 h desde tu último parcial, o mejora al Plan Pro.",
      });
      return;
    }

    try {
      const res = await fetch(`/api/lab/unlock/${id}`, {
        method: "POST",
        headers: csrfHeaders(),
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Error al desbloquear.");
      }
      toast.success("Parcial listo", {
        description: "El enunciado está listo para revisar.",
      });
      navigate(`/lab/preview/${id}`);
    } catch (err: unknown) {
      toast.error("No se pudo abrir el parcial", {
        description: err instanceof Error ? err.message : "Error al desbloquear.",
      });
    }
  };

  const topicGroups = useMemo(() => {
    const groups = new Map<string, Challenge[]>();
    for (const challenge of status?.challenges ?? []) {
      const topic = challenge.topic.trim().toLocaleLowerCase("es-CO");
      groups.set(topic, [...(groups.get(topic) ?? []), challenge]);
    }
    return [...groups.entries()]
      .map(([topic, challenges]) => ({ topic, challenges, meta: getTopicMeta(topic) }))
      .sort((a, b) => a.meta.title.localeCompare(b.meta.title, "es-CO"));
  }, [status]);

  const isBase = user?.plan === "base";
  const isPro = user?.plan === "pro";
  const proQuotaLabel = status?.can_unlock
    ? `${status?.unlocks_remaining ?? 0} de ${status?.daily_limit ?? 10} parciales disponibles hoy`
    : hoursUntil(status?.next_unlock);
  const selectedTopic = topicGroups.find((group) => group.topic === activeTopic);
  const SelectedTopicIcon = selectedTopic?.meta.icon;

  if (loading) return <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground">Cargando parciales...</div>;

  return (
    <>
      <Helmet>
        <title>Koko Lab | Parciales Universitarios</title>
      </Helmet>
      <main className="container mx-auto max-w-6xl px-4 py-8 md:px-8 md:py-12">
        <div className="flex flex-col gap-6 border-b border-border/60 pb-8 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-primary">Koko Lab</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground md:text-4xl">Parciales ordenados por unidad.</h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-muted-foreground">Escoge el bloque que estás estudiando. Solo verás parciales del tema seleccionado.</p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-lg border border-border/60 bg-card px-3 py-2 text-sm">
            {isBase || (isPro && !status?.can_unlock) ? <Clock3 className="h-4 w-4 text-primary" /> : <Unlock className="h-4 w-4 text-primary" />}
            {isBase && !status?.can_unlock
              ? <span>{hoursUntil(status?.next_unlock)}</span>
              : <span>{isBase ? "Un parcial nuevo cada 24 horas" : isPro ? proQuotaLabel : "Acceso a parciales sin límite"}</span>}
          </div>
        </div>

        {loadError ? (
          <section className="mt-8 rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-center">
            <h2 className="text-lg font-semibold text-foreground">No fue posible cargar los parciales</h2>
            <p className="mt-2 text-sm text-muted-foreground">Intenta actualizar la página para volver a consultar el catálogo.</p>
          </section>
        ) : !selectedTopic ? (
          <section className="mt-8">
            <div className="max-w-2xl">
              <h2 className="text-xl font-semibold tracking-tight text-foreground">Elige una unidad</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Cada área reúne solo los parciales relacionados, para que puedas practicar sin mezclar contenidos.</p>
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {topicGroups.map(({ topic, challenges, meta }) => {
                const Icon = meta.icon;
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setActiveTopic(topic)}
                    className="group flex min-h-44 flex-col rounded-xl border border-border/60 bg-card p-6 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/45 hover:shadow-md active:translate-y-0"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
                      <span className="text-sm font-medium text-muted-foreground">{challenges.length} {challenges.length === 1 ? "parcial" : "parciales"}</span>
                    </div>
                    <h3 className="mt-5 text-lg font-semibold tracking-tight text-foreground">{meta.title}</h3>
                    <p className="mt-2 flex-1 text-sm leading-6 text-muted-foreground">{meta.description}</p>
                    <span className="mt-5 inline-flex items-center text-sm font-medium text-primary">Ver parciales <ArrowRight className="ml-1.5 h-4 w-4 transition-transform group-hover:translate-x-0.5" /></span>
                  </button>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="mt-8">
            <button type="button" onClick={() => setActiveTopic(null)} className="inline-flex items-center text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">
              <ArrowLeft className="mr-1.5 h-4 w-4" /> Todas las unidades
            </button>
            <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
              <div>
                <div className="flex items-center gap-2 text-primary">{SelectedTopicIcon && <SelectedTopicIcon className="h-5 w-5" />}<span className="text-sm font-medium">Unidad seleccionada</span></div>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{selectedTopic.meta.title}</h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{selectedTopic.meta.description}</p>
              </div>
              <span className="text-sm text-muted-foreground">{selectedTopic.challenges.length} {selectedTopic.challenges.length === 1 ? "parcial disponible" : "parciales disponibles"}</span>
            </div>
            <div className="mt-6 grid gap-5 md:grid-cols-2">
              {selectedTopic.challenges.map((challenge) => (
            <article key={challenge.id} className="flex min-h-72 flex-col rounded-xl border border-border/60 bg-card p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm font-medium text-primary">{formatLabTopic(challenge.topic)}</span>
                <span className="rounded-md bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">{formatLabDifficulty(challenge.difficulty)}</span>
              </div>
              <h2 className="mt-5 text-xl font-semibold tracking-tight text-foreground">{challenge.title}</h2>
              <p className="mt-3 flex-1 text-sm leading-6 text-muted-foreground">{challenge.summary}</p>
              <Button onClick={() => handleUnlock(challenge.id, challenge.unlocked)} className="mt-6 w-full">
                {challenge.unlocked ? <FolderOpen className="mr-2 h-4 w-4" /> : <LockKeyhole className="mr-2 h-4 w-4" />}
                {challenge.unlocked ? "Abrir parcial" : "Desbloquear parcial"}
              </Button>
            </article>
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  );
};

export default LabCatalog;
