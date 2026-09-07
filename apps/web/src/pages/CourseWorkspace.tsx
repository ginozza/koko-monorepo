import { lazy, Suspense, useEffect, useMemo, useState, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Award, Brain, CheckCircle2, ChevronLeft, ChevronRight, Code2, Sparkles, Terminal, Check } from "lucide-react";
const ActivityRenderer = lazy(() => import("@/components/courses/ActivityRenderer"));
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { csrfHeaders } from "@/lib/csrf";
import { playSound } from "@/lib/sound";
import { toast } from "sonner";
import { UpgradePlanDialog, isTrialLearner } from "@/components/UpgradePlanDialog";

interface GuidedCourse {
  id: string;
  title: string;
  description: string;
  requiresPlan: "base" | "pro" | "plus" | "free_trial";
  moduleIds: string[];
}

interface Module {
  id: string;
  title: string;
  order: number;
  lessonIds: string[];
}

interface Lesson {
  id: string;
  title: string;
  summary: string;
  theory: string;
  videoUrl?: string;
  contentIds: string[];
}

type ActivityType = "exam" | "project" | "lab" | "reading" | "mcq" | "video" | "true_false" | "fill_blank" | "short_answer" | "output_prediction" | "matching" | "code" | "process";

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
  optionExplanations?: string[];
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

const kindLabel: Record<string, string> = {
  reading: "Lectura", mcq: "Pregunta", video: "Video", theory: "Teoría",
  true_false: "V/F", fill_blank: "Completar", short_answer: "Resp. corta",
  output_prediction: "Predicción", matching: "Emparejar", code: "Código",
  lab: "Laboratorio", exam: "Examen", project: "Proyecto", process: "Procesos",
};

const CourseWorkspace = () => {
  const { courseID } = useParams<{ courseID: string }>();
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const isTrial = isTrialLearner(user);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [course, setCourse] = useState<GuidedCourse | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [lessonsByModule, setLessonsByModule] = useState<Record<string, Lesson[]>>({});
  const [contentByLesson, setContentByLesson] = useState<Record<string, ContentItem[]>>({});
  const [currentModuleIndex, setCurrentModuleIndex] = useState(0);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [completedByStep, setCompletedByStep] = useState<Record<string, boolean>>({});
  const [activityScores, setActivityScores] = useState<Record<string, number>>({});
  const [courseCompleted, setCourseCompleted] = useState(false);
  const [earnedBadge, setEarnedBadge] = useState<{id:string;name:string;description:string;courseId:string}|null>(null);
  const [hasNewContent, setHasNewContent] = useState(false);

  const saveProgress = async (completed: Record<string, boolean>, scores: Record<string, number>, classIdx: number, pageIdx: number) => {
    if (!courseID || !user) return;
    try {
      await fetch(`/api/progress/courses/${courseID}`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ classIndex: isTrial ? 0 : classIdx, pageIndex: isTrial ? Math.min(pageIdx, 6) : pageIdx, viewMode: "page", activityScores: scores, completed: false }),
      });
    } catch { /* intentionally empty */ }
  };

  useEffect(() => {
    if (!courseID) return;

    const loadCourse = async () => {
      try {
        const res = await fetch(`/api/guided-courses/${courseID}`, { credentials: "include" });
        if (res.ok) {
          setCourse(await res.json());
        }
      } catch (error) {
        console.error("Failed to load course:", error);
      }
    };

    loadCourse();
  }, [courseID]);

  useEffect(() => {
    const mIds = course?.moduleIds || [];
    if (!mIds.length) {
      return;
    }

    const loadModules = async () => {
      try {
        const results = await Promise.all(
          mIds.map(async (id) => {
            const res = await fetch(`/api/modules/${id}`, { credentials: "include" });
            if (!res.ok) {
              return null;
            }
            return (await res.json()) as Module;
          })
        );

        const ordered = results
          .filter((item): item is Module => item !== null)
          .sort((a, b) => (a.order || 0) - (b.order || 0));

        setModules(ordered);
      } catch (error) {
        console.error("Failed to load modules:", error);
      }
    };

    loadModules().finally(() => setLoading(false));
  }, [course]);

  useEffect(() => {
    if (!courseID || !user) return;
    const load = async () => {
      try {
        const [progressRes, metaRes] = await Promise.all([
          fetch(`/api/progress/courses/${courseID}`, { credentials: "include" }),
          fetch(`/api/public/courses/${courseID}/metadata`, { credentials: "include" }),
        ]);

        const progressData = progressRes.ok ? await progressRes.json() : null;
        const metaData = metaRes.ok ? await metaRes.json() : null;

        if (progressData?.activityScores) {
          const targetModule = isTrial ? 0 : (progressData.classIndex ?? 0);
          const targetPage = isTrial ? 0 : (progressData.pageIndex ?? 0);
          setCurrentModuleIndex(targetModule);
          setActiveStepIndex(targetPage);
          setActivityScores(progressData.activityScores);
          const completed: Record<string, boolean> = {};
          Object.entries(progressData.activityScores || {}).forEach(([id, score]) => {
            if ((score as number) > 0) completed[id] = true;
          });
          setCompletedByStep(completed);

          // Restore completed state from saved progress
          if (!isTrial && progressData.completed) {
            setCourseCompleted(true);
          }

          // Show banner if: student already completed AND course was updated after their last progress save
          if (!isTrial && progressData.completed && metaData?.updatedAt && progressData.updatedAt) {
            const courseUpdated = new Date(metaData.updatedAt).getTime();
            const studentProgress = new Date(progressData.updatedAt).getTime();
            if (courseUpdated > studentProgress) {
              setHasNewContent(true);
            }
          }
        }
      } catch { /* intentionally empty */ }
    };
    void load();
  }, [courseID, user, isTrial]);

  const activeModuleIndex = isTrial ? 0 : currentModuleIndex;

  useEffect(() => {
    const currentModule = modules[activeModuleIndex];
    const lIds = currentModule?.lessonIds || [];
    if (!currentModule?.id || !lIds.length) {
      return;
    }

    const loadModuleData = async () => {
      try {
        const lessonResults = await Promise.all(
          lIds.map(async (id) => {
            const res = await fetch(`/api/lessons/${id}`, { credentials: "include" });
            if (!res.ok) {
              return null;
            }
            return (await res.json()) as Lesson;
          })
        );

        const moduleLessons = lessonResults.filter((item): item is Lesson => item !== null);
        setLessonsByModule((current) => ({
          ...current,
          [currentModule.id]: moduleLessons,
        }));

        const nextContentByLesson: Record<string, ContentItem[]> = {};
        await Promise.all(
          moduleLessons.map(async (lesson) => {
            const cIds = lesson.contentIds || [];
            if (!cIds.length) {
              nextContentByLesson[lesson.id] = [];
              return;
            }

            const contentResults = await Promise.all(
              cIds.map(async (contentID) => {
                const res = await fetch(`/api/content/${contentID}`, { credentials: "include" });
                if (!res.ok) {
                  return null;
                }
                return (await res.json()) as ContentItem;
              })
            );

            nextContentByLesson[lesson.id] = contentResults.filter((item): item is ContentItem => item !== null);
          })
        );

        setContentByLesson((current) => ({
          ...current,
          ...nextContentByLesson,
        }));
      } catch (error) {
        console.error("Failed to load module lessons/content:", error);
      }
    };

    loadModuleData();
  }, [activeModuleIndex, modules, user, isTrial]);

  const currentModule = modules[activeModuleIndex];
  const moduleLessons = currentModule ? lessonsByModule[currentModule.id] || [] : [];

  const steps = useMemo<WorkspaceStep[]>(() => {
    const built: WorkspaceStep[] = [];
    let ordinal = 1;

    moduleLessons.forEach((lesson) => {
      if (lesson.videoUrl) {
        built.push({
          id: `video-${lesson.id}`,
          index: ordinal++,
          title: lesson.title,
          kind: "video",
          lessonID: lesson.id,
          lessonTitle: lesson.title,
          lessonTheory: lesson.theory,
          videoUrl: lesson.videoUrl,
        });
      }

      const lessonContent = contentByLesson[lesson.id] || [];
      lessonContent.forEach((item) => {
        built.push({
          id: item.id,
          index: ordinal++,
          title: item.title,
          kind: item.type,
          lessonID: lesson.id,
          lessonTitle: lesson.title,
          lessonTheory: lesson.theory,
          content: item,
        });
      });
    });

    return built;
  }, [moduleLessons, contentByLesson]);

  useEffect(() => {
    if (activeStepIndex >= steps.length) {
      setActiveStepIndex(Math.max(0, steps.length - 1));
    }
  }, [activeStepIndex, steps.length]);

  const activeStep = steps[activeStepIndex];
  const isProLocked = !isTrial && course?.requiresPlan === "pro" && user?.plan !== "pro" && user?.plan !== "plus";

  const progressValue = useMemo(() => {
    if (!steps.length) return 0;
    return Math.round(((activeStepIndex + 1) / steps.length) * 100);
  }, [activeStepIndex, steps.length]);

  const goToPrevious = () => {
    if (activeStepIndex > 0) {
      setActiveStepIndex((value) => value - 1);
      return;
    }

    if (currentModuleIndex > 0) {
      setCurrentModuleIndex((value) => value - 1);
    }
  };

  const finishCourse = async () => {
    if (isTrial) {
      setUpgradeOpen(true);
      return;
    }
    // Guard: if already completed (loaded from saved progress), do nothing
    if (courseCompleted) return;

    setCourseCompleted(true);
    playSound("success");
    setTimeout(() => playSound("chime"), 200);
    const res = await fetch(`/api/progress/courses/${courseID}`, {
      method: "PUT",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...csrfHeaders() },
      body: JSON.stringify({ classIndex: currentModuleIndex, pageIndex: activeStepIndex, viewMode: "page", activityScores, completed: true }),
    }).catch(() => {});
    if (user) {
      const badgeRes = await fetch(`/api/profiles/${user.username}/badges`, { credentials: "include" }).catch(() => null);
      if (badgeRes?.ok) {
        const badges = await badgeRes.json();
        // Find the badge that belongs to this specific course
        const match = (badges as Array<{ id: string; courseId?: string; badgeClass?: { courseId?: string; name: string; description: string } }>)
          .find((b) => b.courseId === courseID || b.badgeClass?.courseId === courseID);
        if (match && match.badgeClass) {
          setEarnedBadge({ id: match.id, name: match.badgeClass.name, description: match.badgeClass.description, courseId: match.badgeClass.courseId ?? "" });
        }
      }
    }
  };

  const goToNext = () => {
    if (activeStepIndex < steps.length - 1) {
      setActiveStepIndex((value) => value + 1);
      return;
    }

    if (isTrial) {
      setUpgradeOpen(true);
      return;
    }

    if (currentModuleIndex < modules.length - 1) {
      setCurrentModuleIndex((value) => value + 1);
      return;
    }

    // Already completed — don't call finishCourse again (would re-trigger badge/XP logic)
    if (courseCompleted) return;

    finishCourse();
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
    const stepId = activeStep.id;
    const nextCompleted = { ...completedByStep, [stepId]: true };
    setCompletedByStep((prev) => ({ ...prev, [stepId]: true }));
    saveProgress(nextCompleted, activityScores, currentModuleIndex, activeStepIndex);
    setTimeout(() => {
      goToNext();
    }, 350);
  };

  const videoEmbedURL = useMemo(() => {
    const raw = (activeStep?.videoUrl || "").trim();
    if (!raw) {
      return "";
    }

    if (raw.includes("youtube.com/watch?v=")) {
      try {
        const parsed = new URL(raw);
        const id = parsed.searchParams.get("v");
        return id ? `https://www.youtube.com/embed/${id}` : raw;
      } catch {
        return raw;
      }
    }
    if (raw.includes("youtu.be/")) {
      const id = raw.split("youtu.be/")[1]?.split("?")[0];
      return id ? `https://www.youtube.com/embed/${id}` : raw;
    }

    return raw;
  }, [activeStep?.videoUrl]);

  if (!user) {
    return (
      <div className="bn-page">
        <main className="bn-container py-10">
          <Card className="border-border/60 bg-card/40">
            <CardHeader>
              <CardTitle>Debe iniciar sesión</CardTitle>
            </CardHeader>
          </Card>
        </main>
      </div>
    );
  }

  if (isProLocked) {
    return (
      <div className="bn-page">
        <main className="bn-container py-10">
          <Card className="border-border/60 bg-card/40">
            <CardHeader>
              <CardTitle>Contenido de plan Premium bloqueado</CardTitle>
              <CardDescription>Este curso requiere el plan Guiado.</CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild>
                <Link to="/billing">Actualizar plan</Link>
              </Button>
            </CardFooter>
          </Card>
        </main>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="bn-page">
        <main className="bn-container py-10">
          <Card className="border-border/60 bg-card/40">
            <CardContent className="pt-6 text-center text-sm text-muted-foreground">
              Curso no encontrado
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="bn-page">
        <main className="bn-container py-10">
          <CourseWorkspaceSkeleton />
        </main>
      </div>
    );
  }

  if (courseCompleted && earnedBadge) {
    // Show celebration screen only immediately after finishing (earnedBadge is only set by finishCourse())
    return (
      <div className="bn-page">
        <main className="bn-container py-16">
          <div className="mx-auto max-w-lg text-center">
            <div className="mb-6 inline-flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/20">
              <CheckCircle2 className="h-10 w-10 text-emerald-500" />
            </div>
            <h1 className="text-3xl font-bold text-foreground">Curso completado</h1>
            <p className="mt-3 text-muted-foreground">Has finalizado <strong>{course?.title}</strong>.</p>
            <div className="mt-6 rounded-2xl border border-border/40 bg-card/40 p-5">
              <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-3">Certificación obtenida</p>
              <div className="flex items-center gap-4 justify-center">
                {(() => {
                  const cid = (earnedBadge.courseId ?? "").toLowerCase();
                  const Icon = cid.includes("compilers") || cid.includes("compiler")
                    ? Code2
                    : cid.includes("operating") || cid.includes("-os") || cid.includes("os-")
                    ? Terminal
                    : cid.includes("ai") || cid.includes("machine") || cid.includes("neural") || cid.includes("intelligence")
                    ? Brain
                    : Award;
                  return (
                    <div className="flex h-16 w-16 items-center justify-center rounded-xl bg-primary/10">
                      <Icon className="h-8 w-8 text-primary" />
                    </div>
                  );
                })()}
                <div className="text-left">
                  <p className="text-sm font-semibold text-foreground">{earnedBadge.name}</p>
                  <p className="text-xs text-muted-foreground">{earnedBadge.description}</p>
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Verificable en <Link to={`/badges/${earnedBadge.id}`} target="_blank" className="text-primary underline" rel="noreferrer">kokoacademy.xyz/badges/{earnedBadge.id}</Link>
              </p>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">+100 XP</p>
            <div className="mt-8 flex items-center justify-center gap-3">
              <Button asChild>
                <Link to="/dashboard">Ir al inicio</Link>
              </Button>
              <Button variant="outline" onClick={() => setEarnedBadge(null)}>
                Revisar contenido
              </Button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="bn-page select-none">
      <UpgradePlanDialog open={upgradeOpen} onOpenChange={setUpgradeOpen} />
      <main className="bn-container py-6 md:py-8 flex flex-col min-h-[calc(100vh-64px)]">
        <div className="mb-1 shrink-0">
          <Link
            to={`/courses/${courseID}/info`}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Volver al curso
          </Link>
        </div>

        <div className="mb-4 shrink-0">
          <h1 className="text-2xl font-bold text-foreground">{course.title}</h1>
          {isTrial && (
            <p className="mt-2 text-sm text-muted-foreground">
              Prueba gratuita: incluye la primera clase completa (lecturas, quizzes y práctica de código). Para continuar con las clases 2 a {modules.length || 8}, adquiere un plan.
            </p>
          )}
        </div>

        {hasNewContent && (
          <div className="mb-4 shrink-0 flex items-start gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3">
            <Sparkles className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground">El monitor añadió material nuevo desde que completaste este curso.</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Tu certificación sigue siendo válida.{" "}
                <button
                  className="underline underline-offset-2 hover:text-foreground transition-colors"
                  onClick={() => setHasNewContent(false)}
                >
                  Descartar
                </button>
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)] flex-1 min-h-0">
          <aside className="rounded-2xl border border-border/60 bg-card/35 p-3 flex flex-col self-stretch">
            <p className="mb-2 text-xs uppercase tracking-[0.12em] text-muted-foreground shrink-0">Ruta del módulo</p>
            <h2 className="mb-3 text-sm font-semibold text-foreground shrink-0">{currentModule?.title || "Módulo"}</h2>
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
            {isTrial && (
              <div className="mt-3 p-3 rounded-xl border border-primary/20 bg-primary/5 shrink-0">
                <p className="text-xs text-muted-foreground mb-2">
                  Prueba gratuita: incluye la primera clase completa. Para continuar con las clases 2 a {modules.length || 8}, adquiere un plan.
                </p>
                <Button variant="outline" size="sm" className="w-full" onClick={() => setUpgradeOpen(true)}>
                  Desbloquear clases 2 a {modules.length || 8}
                </Button>
              </div>
            )}
          </aside>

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
                      {activeStep.lessonTheory || "Lección de video."}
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
                      onComplete={(activityID, _score) => {
                        const stepId = activeStep.id;
                        const nextCompleted = { ...completedByStep, [stepId]: true };
                        const nextScores = { ...activityScores, [activityID]: _score };
                        setCompletedByStep((prev) => ({ ...prev, [stepId]: true }));
                        setActivityScores((prev) => ({ ...prev, [activityID]: _score }));
                        saveProgress(nextCompleted, nextScores, currentModuleIndex, activeStepIndex);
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
                          try {
                            const errBody = await response.json();
                            if (errBody?.error) errorMsg = errBody.error;
                            if (errBody?.redirect) errorMsg += "|redirect:" + errBody.redirect;
                          } catch { /* ignore parse errors */ }

                          if (response.status === 403) {
                            setUpgradeOpen(true);
                          } else if (response.status === 429) {
                            toast.error("Demasiadas ejecuciones", {
                              description: "Has alcanzado el limite de ejecuciones por minuto. Espera unos segundos.",
                              duration: 5000,
                            });
                          }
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
      </main>
    </div>
  );
};

const CourseWorkspaceSkeleton = () => {
  return (
    <>
      <Card className="mb-4 border-border/60 bg-card/40">
        <CardHeader>
          <Skeleton className="h-6 w-56 rounded-md" />
          <Skeleton className="h-4 w-80 max-w-full rounded-md" />
        </CardHeader>
      </Card>
      <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
        <Card className="border-border/60 bg-card/40">
          <CardHeader>
            <Skeleton className="h-5 w-32 rounded-md" />
          </CardHeader>
          <CardContent className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full rounded-md" />
            ))}
          </CardContent>
        </Card>
        <Card className="border-border/60 bg-card/40">
          <CardHeader>
            <Skeleton className="h-6 w-64 rounded-md" />
            <Skeleton className="h-4 w-44 rounded-md" />
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-3 w-full rounded-full" />
            <Skeleton className="h-4 w-5/6 rounded-md" />
            <Skeleton className="h-4 w-full rounded-md" />
            <Skeleton className="h-4 w-11/12 rounded-md" />
          </CardContent>
        </Card>
      </div>
    </>
  );
};

export default CourseWorkspace;
