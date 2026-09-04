import { lazy, Suspense, useEffect, useMemo, useState, useRef } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, ChevronLeft, ChevronRight, Eye, Check } from "lucide-react";
import { csrfHeaders } from "@/lib/csrf";
import { playSound } from "@/lib/sound";
const ActivityRenderer = lazy(() => import("@/components/courses/ActivityRenderer"));

type ActivityType = "exam" | "project" | "lab" | "reading" | "mcq" | "video" | "true_false" | "fill_blank" | "short_answer" | "output_prediction" | "matching" | "code";

interface ContentItem {
  id: string;
  lessonId: string;
  type: ActivityType;
  title: string;
  statement: string;
  language: string;
  runtimeProfile?: string;
  requiresPosix?: boolean;
  requiresLibraries?: boolean;
  starterCode?: string;
  testCases: Array<{ input: string; expectedOutput: string }>;
  xpReward: number;
  readingContent?: string;
  options?: string[];
  correctIndexes?: number[];
}

interface WorkspaceStep {
  id: string;
  index: number;
  title: string;
  kind: ActivityType | "video" | "theory";
  lessonID: string;
  lessonTitle: string;
  lessonTheory: string;
  videoUrl?: string;
  content?: ContentItem;
}

interface ActivityDraft {
  id: string;
  title: string;
  type: string;
  prompt: string;
  statement?: unknown; // may be string or string[] from parser
  readingContent: string;
  language: string;
  runtimeProfile: string;
  requiresPosix: boolean;
  requiresLibraries: boolean;
  starterCode: string;
  expectedOutput: string;
  options: string[];
  correctIndexes: number[];
  optionExplanations: string[];
  testCases: Array<{ input: string; expectedOutput: string }>;
  videoUrl: string;
  estimatedMinutes?: number;
  // Type-specific metadata from markdown parser
  predictionCode?: string;
  predictionOutput?: string;
  trueFalseAnswer?: boolean;
  shortAnswer?: string;
  blankAnswer?: string;
  matchingPairs?: Array<{ left: string; right: string }>;
  explicitExplanation?: string;
  libraries?: string[];
  correctOption?: unknown; // string index from parser
  correctOption?: unknown; // from parser: single int index
  examMode?: string;
  examQuestions?: Array<{
    id: string; statement: string; options: string[]; correctIndex: number;
  }>;
}

interface ClassDraft {
  id: string;
  title: string;
  summary: string;
  activities: ActivityDraft[];
}

interface CourseDraft {
  id: string;
  title: string;
  subtitle: string;
  domain: string;
  tier: string;
  classes: ClassDraft[];
}

const kindLabel: Record<string, string> = {
  reading: "Lectura", mcq: "Pregunta", video: "Video", theory: "Teoría",
  true_false: "V/F", fill_blank: "Completar", short_answer: "Resp. corta",
  output_prediction: "Predicción", matching: "Emparejar", code: "Código",
  lab: "Laboratorio", exam: "Examen", project: "Proyecto",
};

const normalizeStatement = (v: unknown): string => {
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return (v as unknown[]).map(String).join("\n");
  return "";
};

const buildTypeMetaJSON = (a: ActivityDraft): string | null => {
  switch (a.type) {
    case "true_false":
      return JSON.stringify({ trueFalseAnswer: a.trueFalseAnswer ?? false, affirmation: normalizeStatement(a.statement), explicacion: a.explicitExplanation || "" });
    case "output_prediction":
      return JSON.stringify({ predictionCode: a.predictionCode || "", predictionOutput: a.predictionOutput || "", explicacion: a.explicitExplanation || "" });
    case "matching":
      return JSON.stringify({ matchingPairs: a.matchingPairs || [], instrucciones: normalizeStatement(a.statement) });
    case "fill_blank":
      return JSON.stringify({ blankAnswer: a.blankAnswer || "", explicacion: a.explicitExplanation || "" });
    case "short_answer":
      return JSON.stringify({ shortAnswer: a.shortAnswer || "", explicacion: a.explicitExplanation || "" });
    case "code": case "lab":
      return JSON.stringify({ expectedOutput: a.expectedOutput || "", starterCode: a.starterCode || "", libraries: a.libraries || [], explicacion: a.explicitExplanation || "" });
    default:
      return null;
  }
};

const mapActivityToContent = (activity: ActivityDraft, lessonId: string): ContentItem => {
  const stmt = normalizeStatement(activity.statement) || activity.prompt || "";
  let readingContent = normalizeStatement(activity.readingContent);
  // For non-reading types, prepend type metadata JSON so parseActivityMeta can read it
  const meta = buildTypeMetaJSON(activity);
  if (meta && activity.type !== "reading") {
    readingContent = readingContent ? meta + "\n---\n" + readingContent : meta;
  }
  return {
    id: activity.id,
    lessonId,
    type: (activity.type || "reading") as ActivityType,
    title: activity.title || "Actividad",
    statement: stmt,
    language: activity.language || "python",
    runtimeProfile: activity.runtimeProfile,
    requiresPosix: activity.requiresPosix,
    requiresLibraries: activity.requiresLibraries,
    testCases: (activity.testCases || []).map((tc) => ({
      input: tc.input || "",
      expectedOutput: tc.expectedOutput || "",
    })),
    xpReward: 10,
    starterCode: activity.starterCode || "",
    readingContent,
    options: activity.options?.length ? activity.options : undefined,
    correctIndexes: activity.correctIndexes?.length
      ? activity.correctIndexes
      : activity.correctOption != null
        ? [typeof activity.correctOption === "number" ? activity.correctOption : parseInt(String(activity.correctOption), 10) || 0]
        : undefined,
    optionExplanations: activity.optionExplanations?.length ? activity.optionExplanations : undefined,
  };
};

const CoursePreviewWorkspace = () => {
  const { courseId } = useParams<{ courseId: string }>();
  const [searchParams] = useSearchParams();
  const targetClassId = searchParams.get("class");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [course, setCourse] = useState<CourseDraft | null>(null);
  const [currentModuleIndex, setCurrentModuleIndex] = useState(0);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [completedByStep, setCompletedByStep] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!courseId) return;
    setLoading(true);
    setError("");

    fetch("/api/instructor/content/catalog", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((courses: CourseDraft[]) => {
        const found = courses.find((c) => c.id === courseId);
        if (found) {
          setCourse(found);
          if (targetClassId) {
            const idx = found.classes.findIndex((c) => c.id === targetClassId);
            if (idx >= 0) setCurrentModuleIndex(idx);
          }
        } else {
          setError("Curso no encontrado en el catálogo.");
        }
      })
      .catch(() => setError("Error al cargar el catálogo."))
      .finally(() => setLoading(false));
  }, [courseId, targetClassId]);

  const modules = useMemo(() => {
    if (!course) return [];
    return course.classes.map((cls, idx) => ({
      id: cls.id,
      title: cls.title || `Clase ${idx + 1}`,
      order: idx,
      lessonIds: [`lesson-${cls.id}`],
    }));
  }, [course]);

  const lessonsByModule = useMemo(() => {
    if (!course) return {} as Record<string, { id: string; title: string; summary: string; theory: string; videoUrl?: string; contentIds: string[] }[]>;
    const result: Record<string, { id: string; title: string; summary: string; theory: string; videoUrl?: string; contentIds: string[] }[]> = {};
    course.classes.forEach((cls) => {
      result[cls.id] = [{
        id: `lesson-${cls.id}`,
        title: cls.title || "Clase",
        summary: cls.summary || "",
        theory: cls.summary || "",
        contentIds: cls.activities.map((a) => a.id),
      }];
    });
    return result;
  }, [course]);

  const contentByLesson = useMemo(() => {
    if (!course) return {} as Record<string, ContentItem[]>;
    const result: Record<string, ContentItem[]> = {};
    course.classes.forEach((cls) => {
      const lessonId = `lesson-${cls.id}`;
      result[lessonId] = cls.activities
        .filter((a) => a.type !== "video" || !a.videoUrl)
        .map((a) => mapActivityToContent(a, lessonId));
    });
    return result;
  }, [course]);

  const currentModule = modules[currentModuleIndex];
  const moduleLessons = currentModule ? lessonsByModule[currentModule.id] || [] : [];

  const steps = useMemo<WorkspaceStep[]>(() => {
    if (!course) return [];
    const built: WorkspaceStep[] = [];
    let ordinal = 1;

    moduleLessons.forEach((lesson) => {
      const cls = course.classes.find((c) => `lesson-${c.id}` === lesson.id);
      const activities = cls?.activities || [];

      activities.forEach((activity) => {
        if (activity.type === "video" && activity.videoUrl) {
          built.push({
            id: `video-${activity.id}`,
            index: ordinal++,
            title: activity.title || "Video",
            kind: "video",
            lessonID: lesson.id,
            lessonTitle: lesson.title,
            lessonTheory: lesson.theory,
            videoUrl: activity.videoUrl,
          });
        } else {
          const content = mapActivityToContent(activity, lesson.id);
          built.push({
            id: activity.id,
            index: ordinal++,
            title: activity.title || "Actividad",
            kind: content.type,
            lessonID: lesson.id,
            lessonTitle: lesson.title,
            lessonTheory: lesson.theory,
            content,
          });
        }
      });
    });

    return built;
  }, [moduleLessons, course]);

  useEffect(() => {
    if (activeStepIndex >= steps.length) {
      setActiveStepIndex(Math.max(0, steps.length - 1));
    }
  }, [activeStepIndex, steps.length]);

  const activeStep = steps[activeStepIndex];

  const progressValue = useMemo(() => {
    if (!steps.length) return 0;
    return Math.round(((activeStepIndex + 1) / steps.length) * 100);
  }, [activeStepIndex, steps.length]);

  const goToPrevious = () => {
    if (activeStepIndex > 0) {
      setActiveStepIndex((v) => v - 1);
    } else if (currentModuleIndex > 0) {
      setCurrentModuleIndex((v) => v - 1);
    }
  };

  const goToNext = () => {
    if (activeStepIndex < steps.length - 1) {
      setActiveStepIndex((v) => v + 1);
    } else if (currentModuleIndex < modules.length - 1) {
      setCurrentModuleIndex((v) => v + 1);
      setActiveStepIndex(0);
    }
  };

  const [isVideoAdvancing, setIsVideoAdvancing] = useState(false);
  const videoAdvanceLockRef = useRef(false);

  useEffect(() => {
    setIsVideoAdvancing(false);
    videoAdvanceLockRef.current = false;
  }, [activeStep?.id]);

  const handleMarkVideoComplete = () => {
    if (!activeStep || videoAdvanceLockRef.current || isVideoAdvancing) return;
    videoAdvanceLockRef.current = true;
    setIsVideoAdvancing(true);
    playSound("success");
    setCompletedByStep((prev) => ({ ...prev, [activeStep.id]: true }));
    setTimeout(() => {
      goToNext();
    }, 350);
  };

  const videoEmbedURL = useMemo(() => {
    const raw = (activeStep?.videoUrl || "").trim();
    if (!raw) return "";
    if (raw.includes("youtube.com/watch?v=")) {
      try {
        const id = new URL(raw).searchParams.get("v");
        return id ? `https://www.youtube.com/embed/${id}` : raw;
      } catch { return raw; }
    }
    if (raw.includes("youtu.be/")) {
      const id = raw.split("youtu.be/")[1]?.split("?")[0];
      return id ? `https://www.youtube.com/embed/${id}` : raw;
    }
    return raw;
  }, [activeStep?.videoUrl]);

  if (loading) {
    return (
      <div className="bn-page select-none">
        <main className="bn-container py-8">
          <PreviewSkeleton />
        </main>
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="bn-page select-none">
        <main className="bn-container py-10">
          <Card className="border-border/60 bg-card/40">
            <CardContent className="pt-6 text-center text-sm text-muted-foreground">
              {error || "Curso no encontrado."}
              <div className="mt-4">
                <Button variant="outline" asChild>
                  <Link to="/instructor/content"><ArrowLeft className="mr-1.5 h-4 w-4" /> Volver al editor</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return (
    <div className="bn-page select-none">
      {/* Preview banner */}
      <div className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-amber-500/15 border-b border-amber-500/30 px-4 py-2.5 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-amber-500" />
          <span className="text-sm font-semibold text-amber-300">Modo vista previa</span>
          <span className="hidden sm:inline text-xs text-amber-400/80">
            — Así es como los estudiantes ven "{course.title}"
          </span>
        </div>
        <Button variant="outline" size="sm" asChild className="border-amber-500/40 text-amber-300 hover:bg-amber-500/10 hover:text-amber-200">
          <Link to="/instructor/content">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
            Volver al editor
          </Link>
        </Button>
      </div>

      <main className="bn-container py-6 md:py-8">
        <div className="mb-4">
          <h1 className="text-2xl font-bold text-foreground">{course.title}</h1>
          {course.subtitle && <p className="mt-1 text-sm text-muted-foreground">{course.subtitle}</p>}
        </div>

        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-stretch">
          {/* Sidebar */}
          <aside className="rounded-2xl border border-border/60 bg-card/35 p-3 flex flex-col self-stretch">
            <p className="mb-2 text-xs uppercase tracking-[0.12em] text-muted-foreground shrink-0">
              {course.classes.length > 1 ? "Ruta del módulo" : "Actividades"}
            </p>
            <h2 className="mb-3 text-sm font-semibold text-foreground shrink-0">{currentModule?.title || "Clase"}</h2>
            <div className="flex-1 space-y-2 overflow-y-auto pr-1">
              {steps.map((step, idx) => {
                const active = idx === activeStepIndex;
                const isCompleted = Boolean(completedByStep[step.id]);
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActiveStepIndex(idx)}
                    className={`flex w-full items-start gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                      active
                        ? "border-primary/60 bg-primary/10"
                        : isCompleted
                        ? "border-emerald-500/30 bg-emerald-500/5"
                        : "border-border/40 bg-background/50 hover:border-border/70 hover:bg-background/70"
                    }`}
                  >
                    <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      active ? "bg-primary text-primary-foreground" : isCompleted ? "bg-emerald-500/20 text-emerald-600" : "bg-muted text-muted-foreground"
                    }`}>
                      {step.index}
                    </span>
                    <span className="min-w-0">
                      <span className={`block truncate text-sm font-medium ${isCompleted ? "text-emerald-600" : "text-foreground"}`}>{step.title}</span>
                      <span className={`block text-[11px] uppercase tracking-[0.08em] ${isCompleted ? "text-emerald-500/70" : "text-muted-foreground"}`}>{kindLabel[step.kind] || step.kind}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Main content area */}
          <section className="min-w-0 rounded-2xl border border-border/60 bg-card/35 p-4 md:p-5 flex flex-col self-stretch">
            {activeStep ? (
              <>
                <header className="mb-5 shrink-0 rounded-xl border border-border/50 bg-background/50 p-3.5 md:p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[11px] uppercase tracking-[0.1em] text-primary font-semibold bg-primary/10 px-2 py-0.5 rounded-md">
                          {kindLabel[activeStep.kind] || activeStep.kind}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Paso {Math.min(activeStepIndex + 1, Math.max(steps.length, 1))} de {Math.max(steps.length, 1)}
                        </span>
                      </div>
                      <h3 className="text-lg md:text-xl font-semibold text-foreground truncate">{activeStep.title}</h3>
                    </div>

                    {/* Botones de navegación superiores */}
                    <div className="flex items-center gap-2 self-stretch sm:self-center shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={goToPrevious}
                        disabled={activeStepIndex === 0 && currentModuleIndex === 0}
                        className="h-9 px-3 text-xs"
                      >
                        <ChevronLeft className="mr-1 h-4 w-4" />
                        Anterior
                      </Button>

                      <Button
                        type="button"
                        size="sm"
                        onClick={goToNext}
                        className="h-9 px-3.5 text-xs font-medium shadow-sm bg-primary hover:bg-primary/90 text-primary-foreground"
                      >
                        Siguiente
                        <ChevronRight className="ml-1 h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {/* Barra de progreso del módulo arriba de la caja de actividades */}
                  <div className="space-y-1.5 pt-1 border-t border-border/40">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Progreso del módulo {currentModuleIndex + 1} de {modules.length}</span>
                      <span className="font-medium text-foreground">{progressValue}%</span>
                    </div>
                    <Progress value={progressValue} className="h-1.5" />
                  </div>
                </header>

                {activeStep.kind === "video" ? (
                  <div className="space-y-4">
                    {videoEmbedURL ? (
                      <div className="overflow-hidden rounded-xl border border-border/60 bg-black/50">
                        {videoEmbedURL.includes("youtube.com/embed/") ? (
                          <iframe
                            title={activeStep.title}
                            src={videoEmbedURL}
                            className="aspect-video h-auto w-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        ) : (
                          <video className="aspect-video h-auto w-full" controls src={videoEmbedURL} />
                        )}
                      </div>
                    ) : null}
                    <div className="rounded-xl border border-border/50 bg-background/50 p-3 text-sm text-muted-foreground">
                      {activeStep.lessonTheory || "Video de la clase."}
                    </div>
                    {!completedByStep[activeStep.id] && (
                      <div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={isVideoAdvancing}
                          onClick={handleMarkVideoComplete}
                          className="gap-1.5 transition-all"
                        >
                          {isVideoAdvancing ? (
                            <>
                              <Check className="h-4 w-4 text-emerald-500 animate-in fade-in" />
                              <span className="text-emerald-600 font-medium">Completado</span>
                            </>
                          ) : (
                            "Marcar como completado"
                          )}
                        </Button>
                      </div>
                    )}
                  </div>
                ) : activeStep.content ? (
                  <div className="flex-1 min-h-0 flex flex-col">
                    <Suspense fallback={<div className="flex items-center justify-center p-12"><Skeleton className="h-64 w-full max-w-3xl" /></div>}>
                      <ActivityRenderer
                        activity={activeStep.content}
                        completed={Boolean(completedByStep[activeStep.id])}
                        onComplete={(activityID) => {
                          setCompletedByStep((prev) => ({ ...prev, [activityID]: true }));
                        }}
                        onAdvance={goToNext}
                        onRunCode={async (params) => {
                          const response = await fetch(`/api/content/${activeStep.content?.id}/submit`, {
                            method: "POST",
                            credentials: "include",
                            headers: { "Content-Type": "application/json", ...csrfHeaders() },
                            body: JSON.stringify(params),
                          });
                          if (!response.ok) {
                            let errorMsg = "Failed to submit code";
                            try { const errBody = await response.json(); if (errBody?.error) errorMsg = errBody.error; } catch { /* */ }
                            throw new Error(errorMsg);
                          }
                          const payload = await response.json();
                          return {
                            score: payload?.result?.score || 0,
                            feedback: payload?.result?.feedback || "",
                            testCases: payload?.testCases || [],
                          };
                        }}
                      />
                    </Suspense>
                  </div>
                ) : (
                  <div className="text-sm text-muted-foreground">No hay contenido para este paso.</div>
                )}
              </>
            ) : (
              <div className="text-sm text-muted-foreground">No hay pasos disponibles en este módulo.</div>
            )}
          </section>
        </div>

        {/* Module switcher (only visible when there are multiple classes) */}
        {modules.length > 1 && (
          <div className="mt-4 rounded-2xl border border-border/60 bg-card/35 p-4">
            <p className="mb-3 text-xs uppercase tracking-[0.12em] text-muted-foreground">Clases del curso</p>
            <div className="flex flex-wrap gap-2">
              {modules.map((mod, idx) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => { setCurrentModuleIndex(idx); setActiveStepIndex(0); }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    idx === currentModuleIndex
                      ? "border-primary/60 bg-primary/10 text-primary"
                      : "border-border/40 bg-background/50 text-muted-foreground hover:border-border/70"
                  }`}
                >
                  {mod.title}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

const PreviewSkeleton = () => (
  <>
    <Card className="mb-4 border-border/60 bg-card/40">
      <div className="p-6">
        <Skeleton className="h-6 w-56 rounded-md" />
        <Skeleton className="mt-2 h-4 w-80 max-w-full rounded-md" />
      </div>
    </Card>
    <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
      <Card className="border-border/60 bg-card/40">
        <div className="p-4 space-y-3">
          <Skeleton className="h-5 w-32 rounded-md" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-md" />
          ))}
        </div>
      </Card>
      <Card className="border-border/60 bg-card/40">
        <div className="p-4 space-y-3">
          <Skeleton className="h-6 w-64 rounded-md" />
          <Skeleton className="h-4 w-44 rounded-md" />
          <Skeleton className="h-3 w-full rounded-full" />
          <Skeleton className="h-4 w-5/6 rounded-md" />
          <Skeleton className="h-4 w-full rounded-md" />
        </div>
      </Card>
    </div>
  </>
);

export default CoursePreviewWorkspace;
