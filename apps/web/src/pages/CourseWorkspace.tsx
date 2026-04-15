import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import ActivityRenderer from "@/components/courses/ActivityRenderer";
import { countCourseSteps, getCourseByID } from "@/lib/courseCatalog";
import PlatformHeader from "@/components/layout/PlatformHeader";

type SessionUser = {
  id: string;
  name: string;
  username: string;
  email: string;
  role: string;
  plan: string;
  avatarPreset?: number;
};

const API_URL = (import.meta.env.VITE_API_URL?.trim() || "http://localhost:8080").replace("://localhost:", `://${window.location.hostname}:`).replace("://127.0.0.1:", `://${window.location.hostname}:`);

type ViewMode = "page" | "exam";

const CourseWorkspace = () => {
  const { courseID = "" } = useParams();
  const navigate = useNavigate();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [classIndex, setClassIndex] = useState(0);
  const [pageIndex, setPageIndex] = useState(0);
  const [viewMode, setViewMode] = useState<ViewMode>("page");
  const [activityScores, setActivityScores] = useState<Record<string, number>>({});
  const [courseCompleted, setCourseCompleted] = useState(false);
  const [hydratingProgress, setHydratingProgress] = useState(true);
  const [savingProgress, setSavingProgress] = useState(false);

  const skipFirstPersistRef = useRef(true);

  const course = useMemo(() => getCourseByID(courseID), [courseID]);

  useEffect(() => {
    const loadSession = async () => {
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
        setUser(payload);
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setLoadingSession(false);
      }
    };

    void loadSession();
  }, [navigate]);

  useEffect(() => {
    if (loadingSession || !user || !course) {
      return;
    }

    const loadCourseProgress = async () => {
      try {
        const response = await fetch(`${API_URL}/progress/courses/${course.id}`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          setHydratingProgress(false);
          skipFirstPersistRef.current = true;
          return;
        }

        const progress = (await response.json()) as {
          classIndex: number;
          pageIndex: number;
          viewMode: string;
          activityScores: Record<string, number>;
          completed: boolean;
        };

        const maxClassIndex = Math.max(0, course.classes.length - 1);
        const resolvedClassIndex = Math.min(Math.max(progress.classIndex || 0, 0), maxClassIndex);
        const classPages = course.classes[resolvedClassIndex]?.pages || [];
        const maxPageIndex = Math.max(0, classPages.length - 1);
        const resolvedPageIndex = Math.min(Math.max(progress.pageIndex || 0, 0), maxPageIndex);

        setClassIndex(resolvedClassIndex);
        setPageIndex(resolvedPageIndex);
        setViewMode(progress.viewMode === "exam" ? "exam" : "page");
        setActivityScores(progress.activityScores || {});
        setCourseCompleted(Boolean(progress.completed));
      } catch {
        setClassIndex(0);
        setPageIndex(0);
        setViewMode("page");
        setActivityScores({});
        setCourseCompleted(false);
      } finally {
        setHydratingProgress(false);
        skipFirstPersistRef.current = true;
      }
    };

    void loadCourseProgress();
  }, [course, loadingSession, user]);

  useEffect(() => {
    if (loadingSession || hydratingProgress || !user || !course) {
      return;
    }

    if (skipFirstPersistRef.current) {
      skipFirstPersistRef.current = false;
      return;
    }

    const timeoutID = window.setTimeout(async () => {
      setSavingProgress(true);
      try {
        await fetch(`${API_URL}/progress/courses/${course.id}`, {
          method: "PUT",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            classIndex,
            pageIndex,
            viewMode,
            activityScores,
            completed: courseCompleted,
          }),
        });
      } catch {
        // Keep local progress and retry on next state change.
      } finally {
        setSavingProgress(false);
      }
    }, 350);

    return () => window.clearTimeout(timeoutID);
  }, [
    activityScores,
    classIndex,
    course,
    courseCompleted,
    hydratingProgress,
    loadingSession,
    pageIndex,
    user,
    viewMode,
  ]);

  const currentClass = course?.classes[classIndex];
  const currentPage = currentClass?.pages[pageIndex];
  const currentActivities = useMemo(() => {
    if (!currentClass) {
      return [];
    }
    return viewMode === "page" ? currentClass.pages[pageIndex]?.activities || [] : currentClass.finalExam;
  }, [currentClass, pageIndex, viewMode]);

  const totalSteps = useMemo(() => {
    if (!course) {
      return 1;
    }
    return countCourseSteps(course);
  }, [course]);

  const currentStep = useMemo(() => {
    if (!course || !currentClass) {
      return 0;
    }

    const previousClassSteps = course.classes
      .slice(0, classIndex)
      .reduce((acc, item) => acc + item.pages.length + 1, 0);

    if (viewMode === "page") {
      return previousClassSteps + pageIndex + 1;
    }

    return previousClassSteps + currentClass.pages.length + 1;
  }, [classIndex, course, currentClass, pageIndex, viewMode]);

  const progressValue = Math.round((currentStep / Math.max(totalSteps, 1)) * 100);
  const isGuidedLocked = Boolean(course?.tier === "guided" && user?.plan !== "guided");

  const onActivityComplete = (activityID: string, score: number) => {
    setActivityScores((current) => {
      const previous = current[activityID] || 0;
      if (score <= previous) {
        return current;
      }
      return { ...current, [activityID]: score };
    });
  };

  const runCodeActivity = async (params: {
    activityID: string;
    contentID?: string;
    language: string;
    runtimeProfile?: string;
    code: string;
  }) => {
    if (!params.contentID) {
      return { score: 0, feedback: "Actividad sin contenido evaluable.", testCases: [] };
    }

    const response = await fetch(`${API_URL}/content/${params.contentID}/submit`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        language: params.language,
        runtimeProfile: params.runtimeProfile,
        code: params.code,
        stdin: "",
        timeoutSeconds: 6,
      }),
    });

    if (!response.ok) {
      const failure = (await response.json().catch(() => ({ error: "Error evaluando codigo" }))) as { error?: string };
      throw new Error(failure.error || "Error evaluando codigo");
    }

    const payload = (await response.json()) as {
      result: { score: number; feedback: string; passed: boolean; xpAwarded: number };
      testCases: Array<{ input: string; expected: string; actual: string; passed: boolean }>;
    };

    if (!payload?.result) {
      throw new Error("Respuesta inválida del evaluador");
    }

    const feedbackWithXP = payload.result.passed && payload.result.xpAwarded > 0
      ? `${payload.result.feedback} XP ganado: ${payload.result.xpAwarded}.`
      : payload.result.feedback;

    return {
      score: payload.result.score,
      feedback: feedbackWithXP,
      testCases: payload.testCases || [],
    };
  };

  const goToNext = () => {
    if (!course || !currentClass) {
      return;
    }

    if (viewMode === "page" && pageIndex < currentClass.pages.length - 1) {
      setPageIndex((current) => current + 1);
      return;
    }

    if (viewMode === "page") {
      setViewMode("exam");
      return;
    }

    if (classIndex < course.classes.length - 1) {
      setClassIndex((current) => current + 1);
      setPageIndex(0);
      setViewMode("page");
      return;
    }

    setCourseCompleted(true);
  };

  const goToPrevious = () => {
    if (!currentClass) {
      return;
    }

    if (viewMode === "exam") {
      setViewMode("page");
      setPageIndex(Math.max(0, currentClass.pages.length - 1));
      return;
    }

    if (pageIndex > 0) {
      setPageIndex((current) => current - 1);
    }
  };

  const jumpToClass = (targetClassIndex: number) => {
    setClassIndex(targetClassIndex);
    setPageIndex(0);
    setViewMode("page");
  };

  if (!course) {
    return (
      <div className="min-h-screen bg-background px-4 py-8 text-foreground">
        <div className="mx-auto max-w-2xl rounded-lg border border-border/60 bg-card/40 p-6 text-center">
          <p className="text-lg font-semibold">Curso no encontrado.</p>
          <Button asChild className="mt-4"><Link to="/courses">Volver a cursos</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <div className="bn-page">
      <PlatformHeader user={user} />

      <main className="bn-container py-6 md:py-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-foreground">{course.title}</h1>
            <p className="text-sm text-muted-foreground">{course.subtitle}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={course.tier === "guided" ? "default" : "outline"}>
              {course.tier === "guided" ? "Plan Guiado" : "Plan Base"}
            </Badge>
            <Badge variant="outline">{course.format === "video" ? "Video + Lab" : "Texto + Evaluacion"}</Badge>
          </div>
        </div>

        <Card className="mb-4 border-border/60 bg-card/40">
          <CardContent className="space-y-3 pt-6">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Progreso de clase</span>
              <span>{currentStep}/{totalSteps}</span>
            </div>
            <Progress value={progressValue} />
            <div className="flex flex-wrap gap-2">
              {course.classes.map((item, idx) => (
                <Button
                  key={item.id}
                  type="button"
                  size="sm"
                  variant={idx === classIndex ? "default" : "outline"}
                  onClick={() => jumpToClass(idx)}
                >
                  {item.title}
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>

        {loadingSession || hydratingProgress ? (
          <p className="text-sm text-muted-foreground">Cargando sesion...</p>
        ) : isGuidedLocked ? (
          <Card className="border-border/60 bg-card/40">
            <CardHeader>
              <CardTitle className="text-xl">Curso guiado bloqueado para plan base</CardTitle>
              <CardDescription>
                Este contenido esta disponible en el plan guiado. Actualiza tu membresia para continuar.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button asChild><Link to="/billing">Actualizar plan</Link></Button>
            </CardContent>
          </Card>
        ) : courseCompleted ? (
          <Card className="border-border/60 bg-card/40">
            <CardHeader>
              <CardTitle className="text-xl">Clase completada</CardTitle>
              <CardDescription>
                Finalizaste el flujo del curso. Puedes repetir clases o entrar a monitorias para retroalimentacion.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button onClick={() => {
                setCourseCompleted(false);
                setClassIndex(0);
                setPageIndex(0);
                setViewMode("page");
              }}>
                Reiniciar curso
              </Button>
              <Button asChild variant="outline"><Link to="/live/monitorias">Ir a monitorias</Link></Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
            <section className="rounded-xl border border-border/60 bg-card/40 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-foreground">
                  {viewMode === "exam" ? "Examen final de clase" : currentPage?.title || "Clase"}
                </h2>
                <Badge variant="outline">{viewMode === "exam" ? "Evaluacion" : "Teoria"}</Badge>
              </div>
              <Separator className="mb-3" />

              {viewMode === "exam" ? (
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p>Este examen cierra la clase actual y combina practicas de teoria y aplicacion.</p>
                  <p>Completa cada bloque de evaluacion para consolidar el aprendizaje.</p>
                </div>
              ) : (
                <>
                  <h3 className="text-base font-medium text-foreground">{currentPage?.theoryTitle}</h3>
                  <div className="mt-2 space-y-2 text-sm text-muted-foreground">
                    {(currentPage?.theory || []).map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                  </div>
                </>
              )}
            </section>

            <section className="rounded-xl border border-border/60 bg-card/40 p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-foreground">Zona de evaluacion</h2>
                <Badge variant="outline">{currentActivities.length} actividades</Badge>
              </div>
              <Separator className="mb-3" />

              <div className="space-y-3">
                {currentActivities.map((activity) => (
                  <ActivityRenderer
                    key={activity.id}
                    activity={activity}
                    completed={Boolean(activityScores[activity.id])}
                    onComplete={onActivityComplete}
                    onRunCode={runCodeActivity}
                  />
                ))}
              </div>
            </section>

            <div className="lg:col-span-2">
              <Card className="border-border/60 bg-card/40">
                <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-6">
                  <Button type="button" variant="outline" onClick={goToPrevious}>
                    Pagina anterior
                  </Button>

                  <p className="text-xs text-muted-foreground">
                    Clase {classIndex + 1} de {course.classes.length} · {currentClass?.title}
                    {savingProgress ? " · Guardando progreso..." : ""}
                  </p>

                  <Button type="button" onClick={goToNext}>
                    {viewMode === "exam"
                      ? classIndex < course.classes.length - 1
                        ? "Siguiente clase"
                        : "Finalizar curso"
                      : pageIndex < (currentClass?.pages.length || 1) - 1
                        ? "Siguiente pagina"
                        : "Ir al examen final"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default CourseWorkspace;
