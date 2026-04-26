import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BookOpen, CalendarClock, Crown } from "lucide-react";
import RetroAvatar from "@/components/profile/RetroAvatar";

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
  createdAt: string;
  updatedAt: string;
};

type Lesson = {
  id: string;
  title: string;
  summary: string;
  theory: string;
  videoUrl?: string;
  monitorIds: string[];
  contentIds: string[];
  createdAt: string;
  updatedAt: string;
};

type ContentItem = {
  id: string;
  lessonId: string;
  type: "exercise" | "exam" | "project" | "lab";
  title: string;
  statement: string;
  monitorIds: string[];
  createdAt: string;
  updatedAt: string;
};

type PublicProfile = {
  id: string;
  name: string;
  username: string;
  avatarPreset: number;
};

type MentoringSession = {
  id: string;
  courseId?: string;
  title: string;
  platform: string;
  monitorName: string;
  scheduledAt: string;
  durationMinutes: number;
  status: "upcoming" | "live" | "ended";
};

type TimelineItem = {
  id: string;
  moduleTitle: string;
  lessonTitle: string;
  title: string;
  kind: "video" | "theory" | "exam" | "lab" | "exercise" | "project";
  uploadedAt?: string;
};

const contentKindLabel: Record<TimelineItem["kind"], string> = {
  video: "Video",
  theory: "Teoria",
  exam: "Examen",
  lab: "Laboratorio",
  exercise: "Ejercicio",
  project: "Proyecto",
};

const formatDate = (value?: string) => (value ? new Date(value).toLocaleDateString("es-CO") : "Sin registro");

const CourseInfo = () => {
  const { courseID = "" } = useParams();
  const navigate = useNavigate();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [course, setCourse] = useState<GuidedCourse | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [lessonsByModule, setLessonsByModule] = useState<Record<string, Lesson[]>>({});
  const [contentByLesson, setContentByLesson] = useState<Record<string, ContentItem[]>>({});
  const [monitorProfiles, setMonitorProfiles] = useState<PublicProfile[]>([]);
  const [upcomingSessions, setUpcomingSessions] = useState<MentoringSession[]>([]);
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
        const orderedModules = mods.filter((m): m is Module => m !== null).sort((a, b) => a.order - b.order);
        setModules(orderedModules);

        const moduleLessonsEntries = await Promise.all(
          orderedModules.map(async (moduleItem) => {
            const lessons = await Promise.all(
              moduleItem.lessonIds.map(async (lessonID) => {
                const lessonRes = await fetch(`/api/lessons/${lessonID}`, { credentials: "include" });
                if (!lessonRes.ok) return null;
                return (await lessonRes.json()) as Lesson;
              }),
            );
            return [moduleItem.id, lessons.filter((item): item is Lesson => item !== null)] as const;
          }),
        );

        const nextLessonsByModule: Record<string, Lesson[]> = Object.fromEntries(moduleLessonsEntries);
        setLessonsByModule(nextLessonsByModule);

        const lessonList = Object.values(nextLessonsByModule).flat();
        const contentEntries = await Promise.all(
          lessonList.map(async (lesson) => {
            const content = await Promise.all(
              lesson.contentIds.map(async (contentID) => {
                const contentRes = await fetch(`/api/content/${contentID}`, { credentials: "include" });
                if (!contentRes.ok) return null;
                return (await contentRes.json()) as ContentItem;
              }),
            );
            return [lesson.id, content.filter((item): item is ContentItem => item !== null)] as const;
          }),
        );
        const nextContentByLesson: Record<string, ContentItem[]> = Object.fromEntries(contentEntries);
        setContentByLesson(nextContentByLesson);

        const monitorIDs = Array.from(
          new Set(
            lessonList.flatMap((lesson) => lesson.monitorIds || []).concat(
              Object.values(nextContentByLesson).flatMap((items) => items.flatMap((item) => item.monitorIds || [])),
            ),
          ),
        );
        if (monitorIDs.length > 0) {
          const profileResults = await Promise.all(
            monitorIDs.map(async (monitorID) => {
              const profileRes = await fetch(`/api/profiles/id/${monitorID}`, { credentials: "include" });
              if (!profileRes.ok) return null;
              return (await profileRes.json()) as PublicProfile;
            }),
          );
          setMonitorProfiles(profileResults.filter((item): item is PublicProfile => item !== null));
        } else {
          setMonitorProfiles([]);
        }
      } catch {
        setModules([]);
        setLessonsByModule({});
        setContentByLesson({});
        setMonitorProfiles([]);
      } finally {
        setLoadingModules(false);
      }
    };
    loadModules().catch(() => {});
  }, [course?.moduleIds]);

  useEffect(() => {
    if (loading || !courseID) return;
    const loadUpcomingSessions = async () => {
      try {
        const sessionsRes = await fetch("/api/sessions", { credentials: "include" });
        if (!sessionsRes.ok) {
          setUpcomingSessions([]);
          return;
        }
        const payload = (await sessionsRes.json()) as MentoringSession[];
        const filtered = (payload || [])
          .filter((session) => session.courseId === courseID && session.status !== "ended")
          .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
          .slice(0, 4);
        setUpcomingSessions(filtered);
      } catch {
        setUpcomingSessions([]);
      }
    };
    loadUpcomingSessions().catch(() => {});
  }, [loading, courseID]);

  const timelineItems: TimelineItem[] = modules.flatMap((moduleItem) => {
    const lessons = lessonsByModule[moduleItem.id] || [];
    return lessons.flatMap((lesson) => {
      const lessonItems: TimelineItem[] = [];
      lessonItems.push({
        id: `theory-${lesson.id}`,
        moduleTitle: moduleItem.title,
        lessonTitle: lesson.title,
        title: `Teoria: ${lesson.title}`,
        kind: "theory",
        uploadedAt: lesson.updatedAt || lesson.createdAt || moduleItem.updatedAt || moduleItem.createdAt,
      });
      if (lesson.videoUrl) {
        lessonItems.push({
          id: `video-${lesson.id}`,
          moduleTitle: moduleItem.title,
          lessonTitle: lesson.title,
          title: `Video: ${lesson.title}`,
          kind: "video",
          uploadedAt: lesson.updatedAt || lesson.createdAt || moduleItem.updatedAt || moduleItem.createdAt,
        });
      }
      (contentByLesson[lesson.id] || []).forEach((content) => {
        lessonItems.push({
          id: content.id,
          moduleTitle: moduleItem.title,
          lessonTitle: lesson.title,
          title: content.title,
          kind: content.type,
          uploadedAt: content.updatedAt || content.createdAt || lesson.updatedAt || lesson.createdAt,
        });
      });
      return lessonItems;
    });
  });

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
            {monitorProfiles.length > 0 ? (
              <div>
                <p className="mb-2 text-xs uppercase tracking-[0.14em] text-muted-foreground">Monitores del curso</p>
                <div className="flex flex-wrap gap-2">
                  {monitorProfiles.map((monitor) => (
                    <div key={monitor.id} className="inline-flex items-center gap-2 rounded-full border border-border/40 bg-background/50 px-2.5 py-1">
                      <RetroAvatar avatarPreset={monitor.avatarPreset} className="h-6 w-6" />
                      <span className="text-xs text-foreground">{monitor.name || monitor.username}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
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
            ) : (
              <>
                {modules.length > 0 ? (
                  <div className="space-y-3">
                    <p className="text-sm font-medium text-foreground">Linea de tiempo académica</p>
                    <div className="space-y-3 border-l border-border/40 pl-4">
                      {timelineItems.map((item) => (
                        <div key={item.id} className="relative rounded-xl border border-border/30 bg-background/40 p-3">
                          <span className="absolute -left-[22px] top-4 h-2.5 w-2.5 rounded-full bg-primary" />
                          <p className="text-xs uppercase tracking-wide text-primary">{item.moduleTitle}</p>
                          <p className="text-sm font-semibold text-foreground">{item.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {contentKindLabel[item.kind]} · {item.lessonTitle} · Fecha de subida: {formatDate(item.uploadedAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="space-y-2 rounded-2xl border border-border/35 bg-background/35 p-4">
                  <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                    <CalendarClock className="h-4 w-4 text-primary" /> Proximas monitorias del tema
                  </p>
                  {upcomingSessions.length === 0 ? (
                    <p className="text-xs text-muted-foreground">Aun no hay monitorias programadas para este curso.</p>
                  ) : (
                    <div className="space-y-2">
                      {upcomingSessions.map((session) => (
                        <div key={session.id} className="rounded-lg border border-border/30 bg-background/55 px-3 py-2">
                          <p className="text-sm font-medium text-foreground">{session.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {session.monitorName} · {new Date(session.scheduledAt).toLocaleString("es-CO")} · {session.durationMinutes} min
                          </p>
                          <p className="text-[11px] uppercase tracking-wide text-primary">{session.platform} · {session.status}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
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
