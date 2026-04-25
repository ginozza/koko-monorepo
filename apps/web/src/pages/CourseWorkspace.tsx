import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ChevronLeft, ChevronRight } from "lucide-react";
import ActivityRenderer from "@/components/courses/ActivityRenderer";
import PlatformHeader from "@/components/layout/PlatformHeader";
import { Skeleton } from "@/components/ui/skeleton";

interface GuidedCourse {
  id: string;
  title: string;
  description: string;
  requiresPlan: "base" | "guided";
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

interface ContentItem {
  id: string;
  lessonId: string;
  type: "exercise" | "exam" | "project" | "lab";
  title: string;
  statement: string;
  language: string;
  runtimeProfile?: string;
  requiresPosix?: boolean;
  requiresLibraries?: boolean;
  testCases: Array<{ input: string; expectedOutput: string }>;
  xpReward: number;
}

interface SessionUser {
  id: string;
  email: string;
  plan: "base" | "guided";
}

interface WorkspaceStep {
  id: string;
  index: number;
  title: string;
  kind: "video" | "exercise" | "exam" | "project" | "lab";
  lessonID: string;
  lessonTitle: string;
  lessonTheory: string;
  videoUrl?: string;
  content?: ContentItem;
}

const CourseWorkspace = () => {
  const { courseID } = useParams<{ courseID: string }>();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [course, setCourse] = useState<GuidedCourse | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [lessonsByModule, setLessonsByModule] = useState<Record<string, Lesson[]>>({});
  const [contentByLesson, setContentByLesson] = useState<Record<string, ContentItem[]>>({});
  const [currentModuleIndex, setCurrentModuleIndex] = useState(0);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [completedByStep, setCompletedByStep] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const loadUser = async () => {
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" });
        if (res.ok) {
          setUser(await res.json());
        }
      } catch (error) {
        console.error("Failed to load user:", error);
      }
    };
    loadUser();
  }, []);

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
    if (!course?.moduleIds.length) {
      return;
    }

    const loadModules = async () => {
      try {
        const results = await Promise.all(
          course.moduleIds.map(async (id) => {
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
        setCurrentModuleIndex(0);
      } catch (error) {
        console.error("Failed to load modules:", error);
      }
    };

    loadModules().finally(() => setLoading(false));
  }, [course]);

  useEffect(() => {
    const currentModule = modules[currentModuleIndex];
    if (!currentModule?.id || !currentModule.lessonIds.length) {
      return;
    }

    const loadModuleData = async () => {
      try {
        const lessonResults = await Promise.all(
          currentModule.lessonIds.map(async (id) => {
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
            if (!lesson.contentIds.length) {
              nextContentByLesson[lesson.id] = [];
              return;
            }

            const contentResults = await Promise.all(
              lesson.contentIds.map(async (contentID) => {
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
        setActiveStepIndex(0);
      } catch (error) {
        console.error("Failed to load module lessons/content:", error);
      }
    };

    loadModuleData();
  }, [currentModuleIndex, modules]);

  const currentModule = modules[currentModuleIndex];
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
  const isGuidedLocked = course?.requiresPlan === "guided" && user?.plan !== "guided";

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

  const goToNext = () => {
    if (activeStepIndex < steps.length - 1) {
      setActiveStepIndex((value) => value + 1);
      return;
    }

    if (currentModuleIndex < modules.length - 1) {
      setCurrentModuleIndex((value) => value + 1);
    }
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
        <PlatformHeader user={null} />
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

  if (isGuidedLocked) {
    return (
      <div className="bn-page">
        <PlatformHeader user={user} />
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
        <PlatformHeader user={user} />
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
        <PlatformHeader user={user} />
        <main className="bn-container py-10">
          <CourseWorkspaceSkeleton />
        </main>
      </div>
    );
  }

  return (
    <div className="bn-page">
      <PlatformHeader user={user} />
      <main className="bn-container py-6 md:py-8">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">{course.title}</h1>
            <p className="text-sm text-muted-foreground">{course.description}</p>
          </div>
          <div className="flex items-center gap-2">
            {modules.map((module, idx) => (
              <Button
                key={module.id}
                type="button"
                size="sm"
                variant={idx === currentModuleIndex ? "default" : "outline"}
                onClick={() => setCurrentModuleIndex(idx)}
              >
                M{idx + 1}
              </Button>
            ))}
          </div>
        </div>

        <Card className="mb-4 border-border/60 bg-card/40">
          <CardContent className="pt-6">
            <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>Progreso del módulo</span>
              <span>{progressValue}%</span>
            </div>
            <Progress value={progressValue} />
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="rounded-2xl border border-border/60 bg-card/35 p-3">
            <p className="mb-2 text-xs uppercase tracking-[0.12em] text-muted-foreground">Ruta del módulo</p>
            <h2 className="mb-3 text-sm font-semibold text-foreground">{currentModule?.title || "Módulo"}</h2>
            <div className="max-h-[70vh] space-y-2 overflow-y-auto pr-1">
              {steps.map((step, idx) => {
                const active = idx === activeStepIndex;
                return (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => setActiveStepIndex(idx)}
                    className={`flex w-full items-start gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                      active
                        ? "border-primary/60 bg-primary/10"
                        : "border-border/40 bg-background/50 hover:border-border/70 hover:bg-background/70"
                    }`}
                  >
                    <span className={`mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                      active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                    }`}>
                      {step.index}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-foreground">{step.title}</span>
                      <span className="block text-[11px] uppercase tracking-[0.08em] text-muted-foreground">{step.kind}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="min-w-0 rounded-2xl border border-border/60 bg-card/35 p-4 md:p-5">
            {activeStep ? (
              <>
                <header className="mb-4">
                  <p className="text-xs uppercase tracking-[0.12em] text-muted-foreground">{activeStep.lessonTitle}</p>
                  <h3 className="mt-1 text-xl font-semibold text-foreground">{activeStep.title}</h3>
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
                  </div>
                ) : activeStep.content ? (
                  <ActivityRenderer
                    activity={activeStep.content}
                    completed={Boolean(completedByStep[activeStep.id])}
                    onComplete={() => {
                      setCompletedByStep((current) => ({
                        ...current,
                        [activeStep.id]: true,
                      }));
                      goToNext();
                    }}
                    onRunCode={async (params) => {
                      const response = await fetch(`/api/content/${activeStep.content?.id}/submit`, {
                        method: "POST",
                        credentials: "include",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(params),
                      });

                      if (!response.ok) {
                        throw new Error("Failed to submit code");
                      }

                      const payload = await response.json();
                      return {
                        score: payload?.result?.score || 0,
                        feedback: payload?.result?.feedback || "",
                        testCases: payload?.testCases || [],
                      };
                    }}
                  />
                ) : (
                  <div className="text-sm text-muted-foreground">No hay contenido para este paso.</div>
                )}
              </>
            ) : (
              <div className="text-sm text-muted-foreground">No hay pasos disponibles en este módulo.</div>
            )}
          </section>

          <div className="lg:col-span-2">
            <Card className="border-border/60 bg-card/40">
              <CardContent className="flex items-center justify-between gap-2 pt-6">
                <Button type="button" variant="outline" onClick={goToPrevious}>
                  <ChevronLeft className="mr-1 h-4 w-4" />
                  Anterior
                </Button>

                <p className="text-xs text-muted-foreground">
                  Módulo {currentModuleIndex + 1} de {modules.length} · Paso {Math.min(activeStepIndex + 1, Math.max(steps.length, 1))} de {Math.max(steps.length, 1)}
                </p>

                <Button type="button" onClick={goToNext}>
                  Siguiente
                  <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          </div>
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
