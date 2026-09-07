import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Binary, BookOpen, BrainCircuit, MonitorCog, TreePine, Network, Database, Search, Shield, Atom } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { isTrialLearner } from "@/components/UpgradePlanDialog";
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

type LearningPath = {
  id: string;
  slug: string;
  domain: string;
  title: string;
  description: string;
  level: string;
  moduleIds: string[];
};

type BranchMeta = {
  title: string;
  subtitle: string;
  shieldClassName: string;
  icon: LucideIcon;
};

const PALETTE_ICONS: LucideIcon[] = [Binary, BrainCircuit, MonitorCog, TreePine, Network, Database, Shield, Atom, BookOpen];
const PALETTE_COLORS: string[] = [
  "border-cyan-400/40 bg-cyan-400/15 text-cyan-200",
  "border-emerald-400/40 bg-emerald-400/15 text-emerald-200",
  "border-amber-400/40 bg-amber-400/15 text-amber-200",
  "border-violet-400/40 bg-violet-400/15 text-violet-200",
  "border-sky-400/40 bg-sky-400/15 text-sky-200",
  "border-rose-400/40 bg-rose-400/15 text-rose-200",
  "border-red-400/40 bg-red-400/15 text-red-200",
  "border-orange-400/40 bg-orange-400/15 text-orange-200",
  "border-indigo-400/40 bg-indigo-400/15 text-indigo-200",
];

function hashDomain(domain: string): number {
  let h = 0;
  for (let i = 0; i < domain.length; i++) {
    h = (Math.imul(31, h) + domain.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function resolveBranchMeta(lp: LearningPath): BranchMeta {
  const idx = hashDomain(lp.domain) % PALETTE_ICONS.length;
  return {
    title: lp.title,
    subtitle: lp.description || lp.domain,
    shieldClassName: PALETTE_COLORS[idx % PALETTE_COLORS.length],
    icon: PALETTE_ICONS[idx],
  };
}

const Courses = () => {
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<GuidedCourse[]>([]);
  const [learningPaths, setLearningPaths] = useState<LearningPath[]>([]);
  const [progressByCourse, setProgressByCourse] = useState<Record<string, CourseProgressMeta>>({});
  const [openBranches, setOpenBranches] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCourses, setTotalCourses] = useState(0);
  const PAGE_SIZE = 50;

  useEffect(() => {
    if (authLoading) return;
    const loadData = async () => {
      try {
        setLoading(true);
        const [coursesRes, pathsRes] = await Promise.all([
          fetch(`/api/guided-courses?page=${page}&limit=${PAGE_SIZE}`, { credentials: "include" }),
          fetch("/api/learning-paths", { credentials: "include" }),
        ]);
        if (coursesRes.ok) {
          const coursesData = await coursesRes.json();
          setCourses(coursesData.items ?? coursesData ?? []);
          setTotalPages(coursesData.pages ?? 1);
          setTotalCourses(coursesData.total ?? 0);
        }
        if (pathsRes.ok) {
          const pathsData = await pathsRes.json();
          setLearningPaths(pathsData.items ?? pathsData ?? []);
        }

        if (user) {
          const progressRes = await fetch("/api/progress/courses", { credentials: "include" });
          if (progressRes.ok) {
            const payload = await progressRes.json();
            const mapped = (payload || []).reduce<Record<string, CourseProgressMeta>>(
              (acc, item: { courseId: string; completed?: boolean; classIndex?: number; updatedAt: string }) => {
                acc[item.courseId] = {
                  percent: item.completed ? 100 : Math.min(99, Math.round(((item.classIndex || 0) / 5) * 100)),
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
  }, [authLoading, user, page]);



  const coursesByBranch = useMemo(() => {
    const branches: Record<string, GuidedCourse[]> = {};
    for (const lp of learningPaths) {
      branches[lp.domain] = [];
    }
    for (const course of courses) {
      const domain = course.domain || "general";
      if (!branches[domain]) branches[domain] = [];
      branches[domain].push(course);
    }
    // ensure a branch exists for courses whose learning path wasn't fetched
    return branches;
  }, [courses, learningPaths]);

  const branchMetaByDomain = useMemo(() => {
    const map: Record<string, BranchMeta> = {};
    // Populate from fetched learning paths
    for (const lp of learningPaths) {
      map[lp.domain] = resolveBranchMeta(lp);
    }
    // Generate default meta for any domain that appears in courses but lacks a learning path
    for (const domain of Object.keys(coursesByBranch)) {
      if (!map[domain]) {
        const idx = Math.abs(hashDomain(domain)) % PALETTE_ICONS.length;
        map[domain] = {
          title: domain.charAt(0).toUpperCase() + domain.slice(1),
          subtitle: "Curso sin ruta de aprendizaje",
          shieldClassName: PALETTE_COLORS[idx % PALETTE_COLORS.length],
          icon: PALETTE_ICONS[idx],
        };
      }
    }
    return map;
  }, [learningPaths, coursesByBranch]);

  const filteredCoursesByBranch = useMemo(() => {
    if (!searchQuery.trim()) return coursesByBranch;
    const q = searchQuery.toLowerCase().trim();
    const result: Record<string, GuidedCourse[]> = {};
    for (const [domain, branchCourses] of Object.entries(coursesByBranch)) {
      result[domain] = branchCourses.filter(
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
    const matchingBranches = Object.keys(filteredCoursesByBranch).filter(
      (domain) => filteredCoursesByBranch[domain].length > 0,
    );
    setOpenBranches(matchingBranches);
  }, [searchQuery, filteredCoursesByBranch]);

  const visibleDomains = useMemo(() => {
    return Object.keys(coursesByBranch).sort((a, b) => {
      const aMeta = branchMetaByDomain[a];
      const bMeta = branchMetaByDomain[b];
      return (aMeta?.title || a).localeCompare(bMeta?.title || b);
    });
  }, [coursesByBranch, branchMetaByDomain]);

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
          {isTrialLearner(user) && (
            <div className="mt-4 rounded-xl border border-primary/30 bg-primary/10 p-3.5 text-xs text-foreground">
              <span className="font-semibold text-primary">Alcance de tu prueba gratuita:</span> Tienes acceso a la primera clase completa del curso <strong>Fundamentos del Lenguaje C para Sistemas Operativos</strong> (lecturas, quizzes y práctica en sandbox con código real). Para acceder a las demás clases y a los otros cursos o parciales de Koko Lab, adquiere un plan de pago.
            </div>
          )}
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
            {visibleDomains.map((domain) => {
              const meta = branchMetaByDomain[domain];
              if (!meta) return null;
              const BranchIcon = meta.icon;
              const branchCourses = filteredCoursesByBranch[domain] || [];
              const baseCount = branchCourses.filter((item) => item.requiresPlan === "base").length;
              const premiumCount = branchCourses.filter((item) => item.requiresPlan === "guiado").length;

              return (
                <AccordionItem key={domain} value={domain} className="border-border/25">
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

          {totalPages > 1 ? (
            <div className="mt-6 flex items-center justify-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || loading}
              >
                Anterior
              </Button>
              <span className="text-sm text-muted-foreground">
                Página {page} de {totalPages} ({totalCourses} cursos)
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || loading}
              >
                Siguiente
              </Button>
            </div>
          ) : null}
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
