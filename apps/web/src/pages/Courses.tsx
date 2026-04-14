import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Video, BookOpen, Code2 } from "lucide-react";
import { countCourseSteps, courseCatalog } from "@/lib/courseCatalog";
import PlatformHeader from "@/components/layout/PlatformHeader";

type SessionUser = {
  id: string;
  username: string;
  plan: string;
  avatarPreset?: number;
};

type StoredCourseProgress = {
  courseId: string;
  classIndex: number;
  pageIndex: number;
  viewMode: "page" | "exam";
  completed: boolean;
  updatedAt: string;
};

type CourseProgressMeta = {
  percent: number;
  completed: boolean;
  updatedAt: string;
};

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

const Courses = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(true);
  const [progressByCourse, setProgressByCourse] = useState<Record<string, CourseProgressMeta>>({});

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
        setLoading(false);
      }
    };

    void loadSession();
  }, [navigate]);

  useEffect(() => {
    if (loading || !user) {
      return;
    }

    const loadProgress = async () => {
      setLoadingProgress(true);
      try {
        const response = await fetch(`${API_URL}/progress/courses`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          setProgressByCourse({});
          return;
        }

        const payload = (await response.json()) as StoredCourseProgress[];
        const mapped = payload.reduce<Record<string, CourseProgressMeta>>((acc, item) => {
          const course = courseCatalog.find((entry) => entry.id === item.courseId);
          if (!course) {
            return acc;
          }

          const totalSteps = Math.max(1, countCourseSteps(course));
          const safeClassIndex = Math.min(Math.max(item.classIndex || 0, 0), Math.max(0, course.classes.length - 1));
          const classData = course.classes[safeClassIndex];
          const safePageIndex = Math.min(
            Math.max(item.pageIndex || 0, 0),
            Math.max(0, (classData?.pages.length || 1) - 1),
          );

          const previousClassSteps = course.classes
            .slice(0, safeClassIndex)
            .reduce((sum, classItem) => sum + classItem.pages.length + 1, 0);

          const currentStep = item.completed
            ? totalSteps
            : item.viewMode === "exam"
              ? previousClassSteps + (classData?.pages.length || 0) + 1
              : previousClassSteps + safePageIndex + 1;

          acc[item.courseId] = {
            percent: Math.max(0, Math.min(100, Math.round((currentStep / totalSteps) * 100))),
            completed: Boolean(item.completed),
            updatedAt: item.updatedAt,
          };
          return acc;
        }, {});

        setProgressByCourse(mapped);
      } catch {
        setProgressByCourse({});
      } finally {
        setLoadingProgress(false);
      }
    };

    void loadProgress();
  }, [loading, user]);

  const baseCourses = useMemo(() => courseCatalog.filter((item) => item.tier === "base"), []);
  const guidedCourses = useMemo(() => courseCatalog.filter((item) => item.tier === "guided"), []);

  return (
    <div className="bn-page">
      <PlatformHeader user={user} />

      <main className="bn-container py-8 md:py-10">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground">Cursos y rutas de clase</h1>
        </div>

        <section className="mb-8">
          <div className="mb-3 flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Cursos base (texto + practica)</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {baseCourses.map((course) => (
              <Card key={course.id} className="border-border/60 bg-card/40">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg text-foreground">{course.title}</CardTitle>
                    <Badge variant="outline">Plan Base</Badge>
                  </div>
                  <CardDescription>{course.subtitle}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  <p>{course.description}</p>
                  <p>Clases: {course.classes.length}</p>
                  <p>Formato: teoria + ejercicios + examen final por clase</p>
                  {progressByCourse[course.id] ? (
                    <div className="space-y-1 rounded border border-border/60 bg-background/60 p-2">
                      <div className="flex items-center justify-between text-xs">
                        <span>Progreso guardado</span>
                        <span>{progressByCourse[course.id].percent}%</span>
                      </div>
                      <Progress value={progressByCourse[course.id].percent} />
                    </div>
                  ) : null}
                </CardContent>
                <CardFooter>
                  <Button asChild className="w-full">
                    <Link to={`/courses/${course.id}`}>
                      {progressByCourse[course.id]
                        ? progressByCourse[course.id].completed
                          ? "Revisar curso completado"
                          : "Retomar curso"
                        : "Entrar al curso"}
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </section>

        <section>
          <div className="mb-3 flex items-center gap-2">
            <Video className="h-4 w-4 text-primary" />
            <h2 className="text-lg font-semibold text-foreground">Cursos guiados premium (video + lab + examen)</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {guidedCourses.map((course) => (
              <Card key={course.id} className="border-border/60 bg-card/40">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg text-foreground">{course.title}</CardTitle>
                    <Badge>Plan Guiado</Badge>
                  </div>
                  <CardDescription>{course.subtitle}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-sm text-muted-foreground">
                  <p>{course.description}</p>
                  <p>Clases: {course.classes.length}</p>
                  <div className="flex items-center gap-2 text-xs">
                    <Code2 className="h-3.5 w-3.5" />
                    <span>Secuencia estilo Coursera: video, laboratorio y quiz final</span>
                  </div>
                  {progressByCourse[course.id] ? (
                    <div className="space-y-1 rounded border border-border/60 bg-background/60 p-2">
                      <div className="flex items-center justify-between text-xs">
                        <span>Progreso guardado</span>
                        <span>{progressByCourse[course.id].percent}%</span>
                      </div>
                      <Progress value={progressByCourse[course.id].percent} />
                    </div>
                  ) : null}
                </CardContent>
                <CardFooter>
                  <Button asChild className="w-full">
                    <Link to={`/courses/${course.id}`}>
                      {progressByCourse[course.id]
                        ? progressByCourse[course.id].completed
                          ? "Revisar curso completado"
                          : "Retomar curso guiado"
                        : "Entrar al curso guiado"}
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </section>

        {!loadingProgress && Object.keys(progressByCourse).length === 0 ? (
          <p className="mt-4 text-xs text-muted-foreground">Aun no tienes progreso guardado en cursos.</p>
        ) : null}
      </main>
    </div>
  );
};

export default Courses;
