import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, Crown } from "lucide-react";
import PlatformHeader from "@/components/layout/PlatformHeader";

type SessionUser = {
  id: string;
  username: string;
  plan: string;
  avatarPreset?: number;
};

type GuidedCourse = {
  id: string;
  learningPathId: string;
  title: string;
  description: string;
  requiresPlan: "base" | "guiado";
  moduleIds: string[];
  moduleCount: number;
  domain: string;
  available: boolean;
};

type CourseProgress = {
  courseId: string;
  completed: boolean;
  updatedAt: string;
};

type Module = {
  id: string;
  title: string;
  order: number;
  lessonIds: string[];
};


const CourseInfo = () => {
  const { courseID = "" } = useParams();
  const navigate = useNavigate();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [course, setCourse] = useState<GuidedCourse | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [progress, setProgress] = useState<CourseProgress | null>(null);
  const [loadingModules, setLoadingModules] = useState(false);

  useEffect(() => {
    const loadSession = async () => {
      try {
        const res = await fetch("/api/auth/me", { credentials: "include" });
        if (!res.ok) {
          navigate("/login", { replace: true });
          return;
        }
        setUser(await res.json());
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setLoading(false);
      }
    };
    loadSession().catch(() => {});
  }, [navigate]);

  useEffect(() => {
    if (loading || !courseID) return;
    const loadCourse = async () => {
      try {
        const res = await fetch(`/api/guided-courses/${courseID}`, { credentials: "include" });
        if (!res.ok) {
          setCourse(null);
          return;
        }
        setCourse((await res.json()) as GuidedCourse);
      } catch {
        setCourse(null);
      }
    };
    loadCourse().catch(() => {});
  }, [courseID, loading]);

  useEffect(() => {
    if (!course?.moduleIds.length) return;
    const loadModules = async () => {
      setLoadingModules(true);
      try {
        const mods = await Promise.all(
          course.moduleIds.map(async (id) => {
            const res = await fetch(`/api/modules/${id}`, { credentials: "include" });
            if (!res.ok) return null;
            return (await res.json()) as Module;
          })
        );
        setModules(mods.filter((m) => m !== null));
      } catch {
        setModules([]);
      } finally {
        setLoadingModules(false);
      }
    };
    loadModules().catch(() => {});
  }, [course?.moduleIds]);

  useEffect(() => {
    if (loading || !user || !course) return;
    const loadProgress = async () => {
      try {
        const res = await fetch(`/api/progress/courses/${course.id}`, { credentials: "include" });
        if (!res.ok) {
          setProgress(null);
          return;
        }
        setProgress(await res.json());
      } catch {
        setProgress(null);
      }
    };
    loadProgress().catch(() => {});
  }, [loading, user, course?.id]);


  if (!loading && !course) {
    return (
      <div className="bn-page">
        <PlatformHeader user={user} />
        <main className="bn-container py-10">
          <Card className="border-border/60 bg-card/40">
            <CardHeader>
              <CardTitle className="text-foreground">Curso no encontrado</CardTitle>
              <CardDescription>Este curso no existe.</CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild><Link to="/courses">Volver</Link></Button>
            </CardFooter>
          </Card>
        </main>
      </div>
    );
  }

  if (loading) {
    return <CourseInfoSkeleton />;
  }
  return (
    <div className="bn-page">
      <PlatformHeader user={user} />
      <main className="bn-container py-8 md:py-10">
        <div className="mb-6 rounded-3xl border border-border/40 bg-gradient-to-br from-background via-background to-primary/5 p-5 md:p-6">
          <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Detalle del curso</p>
          <h1 className="mt-2 text-2xl font-bold text-foreground md:text-3xl">{course?.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{course?.description}</p>
        </div>

        <Card className="border-border/60 bg-card/30">
          <CardHeader className="space-y-4 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={course?.requiresPlan === "guiado" ? "default" : "outline"} className="gap-1">
                {course?.requiresPlan === "guiado" ? <Crown className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}
                {course?.requiresPlan === "guiado" ? "Premium" : "Base"}
              </Badge>
            </div>
            <div className="text-sm text-muted-foreground">
              <span className="font-medium">{course?.moduleCount}</span> módulos disponibles
            </div>
          </CardHeader>

          <CardContent className="space-y-4 pt-0">
            {progress ? (
              <div className="text-xs text-muted-foreground">
                {progress.completed ? "✓ Completado" : "En progreso"}
              </div>
            ) : null}
            {loadingModules ? (
              <div className="space-y-2 py-2">
                {Array.from({ length: 3 }).map((_, index) => (
                  <Skeleton key={index} className="h-4 w-full rounded-md" />
                ))}
              </div>
            ) : modules.length > 0 ? (
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">Módulos:</p>
                <ol className="list-inside list-decimal space-y-1 text-sm text-muted-foreground">
                  {modules.map((m) => <li key={m.id}>{m.title} ({m.lessonIds.length} lecciones)</li>)}
                </ol>
              </div>
            ) : null}
          </CardContent>

          <CardFooter className="flex flex-wrap items-center justify-between gap-2">
            <span />
            <div className="flex items-center gap-2">
              <Button asChild variant="outline"><Link to="/courses">Volver</Link></Button>
              <Button asChild><Link to={`/courses/${courseID}/workspace`}>Entrar al curso</Link></Button>
            </div>
          </CardFooter>
        </Card>
      </main>
    </div>
  );
};

const CourseInfoSkeleton = () => {
  return (
    <div className="bn-page">
      <PlatformHeader user={null} />
      <main className="bn-container py-8 md:py-10">
        <div className="mb-6 rounded-3xl border border-border/40 bg-gradient-to-br from-background via-background to-primary/5 p-5 md:p-6">
          <Skeleton className="h-4 w-32 rounded-md" />
          <Skeleton className="mt-3 h-8 w-80 max-w-full rounded-md" />
          <Skeleton className="mt-3 h-4 w-3/4 rounded-md" />
        </div>

        <Card className="border-border/60 bg-card/30">
          <CardHeader className="space-y-4 pb-4">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-4 w-40 rounded-md" />
          </CardHeader>
          <CardContent className="space-y-4 pt-0">
            <Skeleton className="h-4 w-28 rounded-md" />
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-4 w-full rounded-md" />
              ))}
            </div>
          </CardContent>
          <CardFooter className="flex flex-wrap items-center justify-between gap-2">
            <Skeleton className="h-9 w-20 rounded-md" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-9 w-20 rounded-md" />
              <Skeleton className="h-9 w-28 rounded-md" />
            </div>
          </CardFooter>
        </Card>
      </main>
    </div>
  );
};

export default CourseInfo;
