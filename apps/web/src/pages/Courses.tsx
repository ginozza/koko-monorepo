import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Binary, BookOpen, BrainCircuit, ExternalLink, MonitorCog } from "lucide-react";
import { CourseProgram, countCourseSteps, courseCatalog } from "@/lib/courseCatalog";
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

type BranchID = "compilers" | "operating-systems" | "ai";

const branchMeta: Record<BranchID, {
  title: string;
  subtitle: string;
  shieldClassName: string;
  icon: typeof Binary;
}> = {
  compilers: {
    title: "Rama de Compiladores",
    subtitle: "IR, parsing, optimizacion y ejecucion",
    shieldClassName: "border-cyan-400/40 bg-cyan-400/15 text-cyan-200",
    icon: Binary,
  },
  "operating-systems": {
    title: "Rama de Sistemas Operativos",
    subtitle: "Procesos, memoria, scheduler y concurrencia",
    shieldClassName: "border-emerald-400/40 bg-emerald-400/15 text-emerald-200",
    icon: MonitorCog,
  },
  ai: {
    title: "Rama de IA",
    subtitle: "ML, redes neuronales y deep learning",
    shieldClassName: "border-amber-400/40 bg-amber-400/15 text-amber-200",
    icon: BrainCircuit,
  },
};

const API_URL = (import.meta.env.VITE_API_URL?.trim() || "http://localhost:8080")
  .replace("://localhost:", `://${window.location.hostname}:`)
  .replace("://127.0.0.1:", `://${window.location.hostname}:`);

const Courses = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(true);
  const [progressByCourse, setProgressByCourse] = useState<Record<string, CourseProgressMeta>>({});
  const [openBranch, setOpenBranch] = useState<BranchID | "">("operating-systems");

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

  const coursesByBranch = useMemo(() => {
    return {
      compilers: courseCatalog.filter((item) => item.domain === "compilers"),
      "operating-systems": courseCatalog.filter((item) => item.domain === "operating-systems"),
      ai: courseCatalog.filter((item) => item.domain === "ai"),
    } as const;
  }, []);

  const renderCompactCourses = (courses: CourseProgram[]) => {
    if (courses.length === 0) {
      return <p className="text-xs text-muted-foreground">No hay cursos en este filtro.</p>;
    }

    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {courses.map((course) => {
          const progress = progressByCourse[course.id];
          const handles = course.tutors.map((item) => `@${item.handle}`).join(" · ");

          return (
            <article key={course.id} className="flex flex-col rounded-xl border border-border/45 bg-card/20 p-3 transition hover:border-border/80 hover:bg-card/35">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-foreground">{course.title}</p>
                  <p className="text-xs text-muted-foreground">{course.subtitle}</p>
                </div>
                <Badge variant={course.tier === "guided" ? "default" : "outline"} className="gap-1">
                  {course.tier === "guided" ? "Premium" : "Base"}
                </Badge>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{course.classes.length} clases</span>
                {progress ? (
                  <>
                    <span>•</span>
                    <span>{progress.percent}% avance</span>
                  </>
                ) : null}
              </div>

              {progress ? (
                <div className="mt-2 space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Progreso guardado</span>
                    <span>{progress.percent}%</span>
                  </div>
                  <Progress value={progress.percent} />
                </div>
              ) : null}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex -space-x-2">
                    {course.tutors.map((tutor) => (
                      <div key={`${course.id}-${tutor.handle}`} className="overflow-hidden rounded-full ring-2 ring-background">
                        <RetroAvatar avatarPreset={tutor.avatarPreset} className="h-7 w-7" />
                      </div>
                    ))}
                  </div>
                  <div className="leading-tight">
                    <p className="text-[11px] font-medium text-foreground">{handles}</p>
                    <p className="text-[10px] text-muted-foreground">{course.tutors.map((item) => item.name).join(" • ")}</p>
                  </div>
                </div>

                <Button asChild size="sm" variant="outline" className="gap-1.5">
                  <Link to={`/courses/${course.id}/info`} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-3.5 w-3.5" /> Ver más
                  </Link>
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  return (
    <div className="bn-page">
      <PlatformHeader user={user} />

      <main className="bn-container py-8 md:py-10">
        <div className="mb-6 rounded-3xl border border-border/40 bg-gradient-to-br from-background via-background to-primary/5 p-5 md:p-6">
          <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Catalogo academico</p>
          <h1 className="mt-2 text-2xl font-bold text-foreground md:text-3xl">Ramas academicas</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Explora cada rama, revisa cursos cortos y abre el detalle completo en una pestaña separada.
          </p>
        </div>

        <section>
          <Accordion
            type="single"
            collapsible
            value={openBranch}
            onValueChange={(value) => setOpenBranch(value as BranchID | "")}
            className="rounded-2xl border border-border/30 bg-background/30 px-5"
          >
            {(Object.keys(branchMeta) as BranchID[]).map((branchID) => {
              const meta = branchMeta[branchID];
              const BranchIcon = meta.icon;
              const branchCourses = coursesByBranch[branchID];
              const baseCount = branchCourses.filter((item) => item.tier === "base").length;
              const premiumCount = branchCourses.filter((item) => item.tier === "guided").length;

              return (
                <AccordionItem key={branchID} value={branchID} className="border-border/25">
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex w-full items-center justify-between gap-3 pr-4 text-left">
                      <div className="flex items-center gap-3">
                        <div className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${meta.shieldClassName}`}>
                          <BranchIcon className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-foreground">{meta.title}</p>
                          <p className="text-xs text-muted-foreground">{meta.subtitle}</p>
                        </div>
                      </div>
                      <div className="hidden items-center gap-2 md:flex">
                        <Badge variant="outline">{baseCount} base</Badge>
                        <Badge className="gap-1"><BookOpen className="h-3.5 w-3.5" /> {premiumCount} premium</Badge>
                      </div>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <Tabs defaultValue="all" className="mt-2">
                      <TabsList className="mb-3 grid w-full grid-cols-3">
                        <TabsTrigger value="all">Todos</TabsTrigger>
                        <TabsTrigger value="base">Base</TabsTrigger>
                        <TabsTrigger value="premium">Premium</TabsTrigger>
                      </TabsList>

                      <TabsContent value="all">{renderCompactCourses(branchCourses)}</TabsContent>

                      <TabsContent value="base">
                        {renderCompactCourses(branchCourses.filter((course) => course.tier === "base"))}
                      </TabsContent>

                      <TabsContent value="premium">
                        {renderCompactCourses(branchCourses.filter((course) => course.tier === "guided"))}
                      </TabsContent>
                    </Tabs>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </section>

        {!loadingProgress && Object.keys(progressByCourse).length === 0 ? (
          <p className="mt-4 text-xs text-muted-foreground">Aun no tienes progreso guardado en cursos.</p>
        ) : null}
      </main>
    </div>
  );
};

export default Courses;
