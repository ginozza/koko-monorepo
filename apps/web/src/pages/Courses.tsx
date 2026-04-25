import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Binary, BookOpen, BrainCircuit, MonitorCog } from "lucide-react";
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

type CourseProgressMeta = {
  percent: number;
  completed: boolean;
  updatedAt: string;
};

type BranchID = "compilers" | "operating-systems" | "ai";

const branchMeta: Record<BranchID, { title: string; subtitle: string; shieldClassName: string; icon: typeof Binary }> = {
  compilers: {
    title: "Rama de Compiladores",
    subtitle: "IR, parsing, optimización y ejecución",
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

const domainToBranch: Record<string, BranchID> = {
  compilers: "compilers",
  "operating-systems": "operating-systems",
  ai: "ai",
};

const Courses = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<GuidedCourse[]>([]);
  const [progressByCourse, setProgressByCourse] = useState<Record<string, CourseProgressMeta>>({});
  const [openBranch, setOpenBranch] = useState<BranchID | "">("operating-systems");

  useEffect(() => {
    const loadSession = async () => {
      try {
        const response = await fetch("/api/auth/me", { credentials: "include" });
        if (!response.ok) {
          navigate("/login", { replace: true });
          return;
        }
        setUser(await response.json());
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setLoading(false);
      }
    };
    loadSession().catch(() => {});
  }, [navigate]);

  useEffect(() => {
    const loadCatalog = async () => {
      try {
        const res = await fetch("/api/guided-courses", { credentials: "include" });
        if (!res.ok) return;
        setCourses((await res.json()) as GuidedCourse[]);
      } catch {
        setCourses([]);
      }
    };
    if (!loading) {
      loadCatalog().catch(() => {});
    }
  }, [loading]);

  useEffect(() => {
    if (loading || !user) return;

    const loadProgress = async () => {
      try {
        const res = await fetch("/api/progress/courses", { credentials: "include" });
        if (!res.ok) return;
        const payload = await res.json();

        const mapped = (payload || []).reduce<Record<string, CourseProgressMeta>>((acc, item: any) => {
          const course = courses.find((c) => c.id === item.courseId);
          if (!course) return acc;
          const totalSteps = Math.max(1, course.moduleCount);
          const currentStep = item.completed ? totalSteps : Math.min(totalSteps, (item.classIndex || 0) + 1);
          acc[item.courseId] = {
            percent: Math.round((currentStep / totalSteps) * 100),
            completed: item.completed || false,
            updatedAt: item.updatedAt,
          };
          return acc;
        }, {});
        setProgressByCourse(mapped);
      } catch {
        setProgressByCourse({});
      }
    };

    loadProgress().catch(() => {});
  }, [loading, user, courses]);

  const coursesByBranch = useMemo(() => {
    const branches: Record<BranchID, GuidedCourse[]> = {
      compilers: [],
      "operating-systems": [],
      ai: [],
    };
    courses.forEach((course) => {
      const branch = domainToBranch[course.domain] || ("operating-systems" as BranchID);
      branches[branch].push(course);
    });
    return branches;
  }, [courses]);

  const renderCompactCourses = (courseList: GuidedCourse[]) => {
    if (courseList.length === 0) {
      return <p className="text-xs text-muted-foreground">No cursos disponibles en esta categoría.</p>;
    }

    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {courseList.map((course) => {
          const progress = progressByCourse[course.id];
          return (
            <article key={course.id} className="flex flex-col rounded-xl border border-border/45 bg-card/20 p-3 transition hover:border-border/80 hover:bg-card/35">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-foreground">{course.title}</p>
                  <p className="text-xs text-muted-foreground">{course.description}</p>
                </div>
                <Badge variant={course.requiresPlan === "guiado" ? "default" : "outline"} className="gap-1">
                  {course.requiresPlan === "guiado" ? "Premium" : "Base"}
                </Badge>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span>{course.moduleCount} módulos</span>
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
                    <span className="text-muted-foreground">Progreso</span>
                    <span>{progress.percent}%</span>
                  </div>
                  <Progress value={progress.percent} />
                </div>
              ) : null}

              <div className="mt-3 flex justify-end">
                <Button asChild size="sm" variant="outline">
                  <Link to={`/courses/${course.id}/info`}>Ver más</Link>
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    );
  };

  if (loading) {
    return <CoursesSkeleton />;
  }

  return (
    <div className="bn-page">
      <PlatformHeader user={user} />

      <main className="bn-container py-8 md:py-10">
        <div className="mb-6 rounded-3xl border border-border/40 bg-gradient-to-br from-background via-background to-primary/5 p-5 md:p-6">
          <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Catálogo académico</p>
          <h1 className="mt-2 text-2xl font-bold text-foreground md:text-3xl">Ramas académicas</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Explora nuestras rama y conoce cada curso.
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
              const baseCount = branchCourses.filter((item) => item.requiresPlan === "base").length;
              const premiumCount = branchCourses.filter((item) => item.requiresPlan === "guiado").length;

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
                        <Badge className="gap-1">
                          <BookOpen className="h-3.5 w-3.5" /> {premiumCount} premium
                        </Badge>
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
                        {renderCompactCourses(branchCourses.filter((course) => course.requiresPlan === "base"))}
                      </TabsContent>

                      <TabsContent value="premium">
                        {renderCompactCourses(branchCourses.filter((course) => course.requiresPlan === "guiado"))}
                      </TabsContent>
                    </Tabs>
                  </AccordionContent>
                </AccordionItem>
              );
            })}
          </Accordion>
        </section>
      </main>
    </div>
  );
};

const CoursesSkeleton = () => {
  return (
    <div className="bn-page">
      <PlatformHeader user={null} />
      <main className="bn-container py-8 md:py-10">
        <div className="mb-6 rounded-3xl border border-border/40 bg-gradient-to-br from-background via-background to-primary/5 p-5 md:p-6">
          <Skeleton className="h-4 w-36 rounded-md" />
          <Skeleton className="mt-3 h-8 w-64 rounded-md" />
          <Skeleton className="mt-3 h-4 w-full max-w-2xl rounded-md" />
        </div>

        <div className="rounded-2xl border border-border/30 bg-background/30 px-5 py-4">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="mb-4 rounded-2xl border border-border/25 bg-background/40 p-4 last:mb-0">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-2">
                  <Skeleton className="h-5 w-52 rounded-md" />
                  <Skeleton className="h-4 w-72 rounded-md" />
                </div>
                <Skeleton className="h-8 w-20 rounded-full" />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 3 }).map((__, cardIndex) => (
                  <div key={cardIndex} className="rounded-xl border border-border/25 bg-background/40 p-3">
                    <Skeleton className="mb-2 h-4 w-28 rounded-md" />
                    <Skeleton className="mb-2 h-4 w-5/6 rounded-md" />
                    <Skeleton className="h-2 w-full rounded-full" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
};

export default Courses;
