import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { BookOpen, Clock3, Crown, Trophy, Video } from "lucide-react";
import { CourseActivity, CourseProgram, countCourseSteps, getCourseByID } from "@/lib/courseCatalog";
import PlatformHeader from "@/components/layout/PlatformHeader";
import RetroAvatar from "@/components/profile/RetroAvatar";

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

type CourseTimelineEntry = {
  id: string;
  kindLabel: string;
  title: string;
  description: string;
};

const API_URL = (import.meta.env.VITE_API_URL?.trim() || "http://localhost:8080")
  .replace("://localhost:", `://${window.location.hostname}:`)
  .replace("://127.0.0.1:", `://${window.location.hostname}:`);

const getActivityTypeLabel = (activity: CourseActivity) => {
  if (activity.type === "video") {
    return "Video";
  }
  if (activity.type === "code") {
    return "Laboratorio";
  }
  return "Quiz";
};

const buildCourseTimeline = (course: CourseProgram): CourseTimelineEntry[] => {
  const entries: CourseTimelineEntry[] = [];

  course.classes.forEach((classItem, classIndex) => {
    entries.push({
      id: `${course.id}-${classItem.id}-class`,
      kindLabel: "Clase",
      title: `Clase ${classIndex + 1}: ${classItem.title}`,
      description: `${classItem.pages.length} sesiones de contenido`,
    });

    entries.push({
      id: `${course.id}-${classItem.id}-exam`,
      kindLabel: "Examen",
      title: `Evaluacion final de ${classItem.title}`,
      description: `${classItem.finalExam.length} actividades de cierre`,
    });

    const firstActivity = classItem.pages.flatMap((page) => page.activities)[0];
    if (firstActivity) {
      entries.push({
        id: `${course.id}-${classItem.id}-focus`,
        kindLabel: getActivityTypeLabel(firstActivity),
        title: firstActivity.title,
        description: "Actividad destacada de la clase",
      });
    }
  });

  return entries;
};

const CourseInfo = () => {
  const { courseID = "" } = useParams();
  const navigate = useNavigate();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState<CourseProgressMeta | null>(null);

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
        setLoading(false);
      }
    };

    void loadSession();
  }, [navigate]);

  useEffect(() => {
    if (loading || !user || !course) {
      return;
    }

    const loadProgress = async () => {
      try {
        const response = await fetch(`${API_URL}/progress/courses`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          setProgress(null);
          return;
        }

        const payload = (await response.json()) as StoredCourseProgress[];
        const found = payload.find((item) => item.courseId === course.id);
        if (!found) {
          setProgress(null);
          return;
        }

        const totalSteps = Math.max(1, countCourseSteps(course));
        const safeClassIndex = Math.min(Math.max(found.classIndex || 0, 0), Math.max(0, course.classes.length - 1));
        const classData = course.classes[safeClassIndex];
        const safePageIndex = Math.min(
          Math.max(found.pageIndex || 0, 0),
          Math.max(0, (classData?.pages.length || 1) - 1),
        );

        const previousClassSteps = course.classes
          .slice(0, safeClassIndex)
          .reduce((sum, classItem) => sum + classItem.pages.length + 1, 0);

        const currentStep = found.completed
          ? totalSteps
          : found.viewMode === "exam"
            ? previousClassSteps + (classData?.pages.length || 0) + 1
            : previousClassSteps + safePageIndex + 1;

        setProgress({
          percent: Math.max(0, Math.min(100, Math.round((currentStep / totalSteps) * 100))),
          completed: Boolean(found.completed),
          updatedAt: found.updatedAt,
        });
      } catch {
        setProgress(null);
      }
    };

    void loadProgress();
  }, [course, loading, user]);

  if (!course) {
    return (
      <div className="bn-page">
        <PlatformHeader user={user} />
        <main className="bn-container py-10">
          <Card className="border-border/60 bg-card/40">
            <CardHeader>
              <CardTitle className="text-foreground">Curso no encontrado</CardTitle>
              <CardDescription>
                Este curso no existe en el catalogo actual.
              </CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild>
                <Link to="/courses">Volver a cursos</Link>
              </Button>
            </CardFooter>
          </Card>
        </main>
      </div>
    );
  }

  const timeline = buildCourseTimeline(course);
  const handles = course.tutors.map((item) => `@${item.handle}`).join(" · ");

  return (
    <div className="bn-page">
      <PlatformHeader user={user} />

      <main className="bn-container py-8 md:py-10">
        <div className="mb-6 rounded-3xl border border-border/40 bg-gradient-to-br from-background via-background to-primary/5 p-5 md:p-6">
          <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Detalle del curso</p>
          <h1 className="mt-2 text-2xl font-bold text-foreground md:text-3xl">{course.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{course.subtitle}</p>
        </div>

        <Card className="border-border/60 bg-card/30">
          <CardHeader className="space-y-4 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={course.tier === "guided" ? "default" : "outline"} className="gap-1">
                {course.tier === "guided" ? <Crown className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}
                {course.tier === "guided" ? "Premium" : "Base"}
              </Badge>
              <Badge variant="outline" className="gap-1">
                <Video className="h-3.5 w-3.5" />
                {course.format === "video" ? "Formato video" : "Formato texto"}
              </Badge>
            </div>

            <CardDescription>{course.description}</CardDescription>

            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <p className="inline-flex items-center gap-1.5">
                <BookOpen className="h-4 w-4 text-primary" />
                <span>{course.classes.length} clases</span>
              </p>
              <span>•</span>
              <p className="inline-flex items-center gap-1.5">
                <Clock3 className="h-4 w-4 text-primary" />
                <span>{course.estimatedHours} horas requeridas</span>
              </p>
              <span>•</span>
              <p className="inline-flex items-center gap-1.5">
                <Trophy className="h-4 w-4 text-primary" />
                <span>{course.completionXP} XP al finalizar</span>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <div className="flex -space-x-2">
                {course.tutors.map((tutor) => (
                  <div key={`${course.id}-${tutor.handle}`} className="overflow-hidden rounded-full ring-2 ring-background">
                    <RetroAvatar avatarPreset={tutor.avatarPreset} className="h-8 w-8" />
                  </div>
                ))}
              </div>
              <div className="leading-tight">
                <p className="text-sm font-medium text-foreground">{handles}</p>
                <p className="text-xs text-muted-foreground">{course.tutors.map((item) => item.name).join(" • ")}</p>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pt-0">
            {progress ? (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Progreso guardado</span>
                  <span>{progress.percent}%</span>
                </div>
                <Progress value={progress.percent} />
              </div>
            ) : null}

            <div className="rounded-xl border border-border/50 bg-background/35 p-4">
              <ol className="border-l border-border/50 pl-4">
                {timeline.map((entry, index) => (
                  <li key={entry.id} className="relative mb-4 last:mb-0">
                    <span className="absolute -left-[1.35rem] inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/20 text-[11px] font-semibold text-primary">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1 pl-2">
                      <p className="text-sm font-medium text-foreground">{entry.title}</p>
                      <p className="text-xs text-muted-foreground">{entry.description}</p>
                      <p className="mt-1 text-[11px] text-primary/90">{entry.kindLabel}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </CardContent>

          <CardFooter className="flex flex-wrap items-center justify-between gap-2">
            <span />
            <div className="flex items-center gap-2">
              <Button asChild variant="outline">
                <Link to="/courses">Volver a cursos</Link>
              </Button>
              <Button asChild>
                <Link to={`/courses/${course.id}`}>Entrar al curso</Link>
              </Button>
            </div>
          </CardFooter>
        </Card>
      </main>
    </div>
  );
};

export default CourseInfo;
