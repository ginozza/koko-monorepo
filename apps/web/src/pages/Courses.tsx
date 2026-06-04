import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Binary, BookOpen, BrainCircuit, MonitorCog, TreePine, Network, Database, Search, Shield } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import PlatformHeader from "@/components/layout/PlatformHeader";
import LandingFooter from "@/components/landing/LandingFooter";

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

type BranchID = "compilers" | "operating-systems" | "ai" | "data-structures" | "networks" | "databases" | "cybersecurity";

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
  "data-structures": {
    title: "Estructuras de Datos",
    subtitle: "Arboles, grafos, hash tables y complejidad algoritmica",
    shieldClassName: "border-violet-400/40 bg-violet-400/15 text-violet-200",
    icon: TreePine,
  },
  networks: {
    title: "Redes",
    subtitle: "Modelos OSI/TCP-IP, protocolos, enrutamiento y seguridad",
    shieldClassName: "border-sky-400/40 bg-sky-400/15 text-sky-200",
    icon: Network,
  },
  databases: {
    title: "Bases de Datos",
    subtitle: "SQL, NoSQL, modelado relacional y optimizacion de consultas",
    shieldClassName: "border-rose-400/40 bg-rose-400/15 text-rose-200",
    icon: Database,
  },
  cybersecurity: {
    title: "Ciberseguridad",
    subtitle: "Criptografia, hardening, analisis forense y ethical hacking",
    shieldClassName: "border-red-400/40 bg-red-400/15 text-red-200",
    icon: Shield,
  },
};

const domainToBranch: Record<string, BranchID> = {
  compilers: "compilers",
  "operating-systems": "operating-systems",
  ai: "ai",
  "data-structures": "data-structures",
  networks: "networks",
  databases: "databases",
  cybersecurity: "cybersecurity",
};

const Courses = () => {
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<GuidedCourse[]>([]);
  const [progressByCourse, setProgressByCourse] = useState<Record<string, CourseProgressMeta>>({});
  const [openBranches, setOpenBranches] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    if (authLoading) return;
    const loadData = async () => {
      try {
        const coursesRes = await fetch("/api/guided-courses", { credentials: "include" });
        if (coursesRes.ok) setCourses(await coursesRes.json());

        if (user) {
          const progressRes = await fetch("/api/progress/courses", { credentials: "include" });
          if (progressRes.ok) {
            const payload = await progressRes.json();
            const mapped = (payload || []).reduce<Record<string, CourseProgressMeta>>(
              (acc, item: { courseId: string; completed?: boolean; classIndex?: number; updatedAt: string }) => {
                acc[item.courseId] = {
                  percent: Math.round(((item.completed ? 1 : (item.classIndex || 0) / 1) * 100)),
                  completed: item.completed || false,
                  updatedAt: item.updatedAt,
                };
                return acc;
              },
              {},
            );
            setProgressByCourse(mapped);
          }
        } else {
          setProgressByCourse({});
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [authLoading, user]);

  const coursesByBranch = useMemo(() => {
    const branches: Record<BranchID, GuidedCourse[]> = {
      compilers: [],
      "operating-systems": [],
      ai: [],
      "data-structures": [],
      networks: [],
      databases: [],
      cybersecurity: [],
    };
    courses.forEach((course) => {
      const branch = domainToBranch[course.domain] || ("operating-systems" as BranchID);
      if (branches[branch]) {
        branches[branch].push(course);
      }
    });
    return branches;
  }, [courses]);

  const filteredCoursesByBranch = useMemo(() => {
    if (!searchQuery.trim()) return coursesByBranch;
    const q = searchQuery.toLowerCase().trim();
    const result: Record<BranchID, GuidedCourse[]> = {
      compilers: [],
      "operating-systems": [],
      ai: [],
      "data-structures": [],
      networks: [],
      databases: [],
      cybersecurity: [],
    };
    for (const branchID of Object.keys(result) as BranchID[]) {
      result[branchID] = (coursesByBranch[branchID] || []).filter(
        (course) =>
          course.title.toLowerCase().includes(q) ||
          course.description.toLowerCase().includes(q),
      );
    }
    return result;
  }, [coursesByBranch, searchQuery]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setOpenBranches([]);
      return;
    }
    const q = searchQuery.toLowerCase().trim();
    const matchingBranches = (Object.keys(branchMeta) as BranchID[]).filter((branchID) =>
      filteredCoursesByBranch[branchID].length > 0,
    );
    setOpenBranches(matchingBranches);
  }, [searchQuery, filteredCoursesByBranch]);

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

  if (authLoading || loading) {
    return <CoursesSkeleton user={user} />;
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

        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar cursos por título o descripción..."
            className="pl-9"
          />
        </div>

        <section>
          <Accordion
            type="multiple"
            value={openBranches}
            onValueChange={setOpenBranches}
            className="rounded-2xl border border-border/30 bg-background/30 px-5"
          >
            {(Object.keys(branchMeta) as BranchID[]).map((branchID) => {
              const meta = branchMeta[branchID];
              const BranchIcon = meta.icon;
              const branchCourses = filteredCoursesByBranch[branchID];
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
      {!user && <LandingFooter />}
    </div>
  );
};

const CoursesSkeleton = ({ user }: { user: SessionUser | null }) => {
  return (
    <div className="bn-page">
      <PlatformHeader user={user} />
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
      {!user && <LandingFooter />}
    </div>
  );
};

export default Courses;
