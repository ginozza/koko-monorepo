import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { BookOpen, CalendarClock, CheckCircle2, Clock3, Crown, GraduationCap, Star } from "lucide-react";
import RetroAvatar from "@/components/profile/RetroAvatar";
import PlatformHeader from "@/components/layout/PlatformHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import { useAuth } from "@/contexts/AuthContext";
import { csrfHeaders } from "@/lib/csrf";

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

type LearningPath = {
  id: string;
  title: string;
  level: "beginner" | "intermediate" | "advanced" | string;
  domain: string;
};

type CourseProgress = {
  courseId: string;
  completed: boolean;
  updatedAt: string;
};

type CourseEnrollment = {
  courseId: string;
  status: "enrolled" | "completed";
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
  type: "exercise" | "exam" | "project" | "lab" | "reading" | "mcq" | "video" | "true_false" | "fill_blank" | "short_answer" | "output_prediction" | "matching" | "code";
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
  kind: ContentItem["type"] | "video" | "theory";
  uploadedAt?: string;
};

type CourseMetadata = {
  courseId: string;
  whatYouWillLearn: string[];
  skills: string[];
  estimatedDurationHours: number;
  level: "beginner" | "intermediate" | "advanced" | string;
  ratingAverage: number;
  ratingCount: number;
};

type CourseReview = {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
};

const contentKindLabel: Record<TimelineItem["kind"], string> = {
  video: "Video",
  theory: "Teoría",
  exam: "Examen",
  lab: "Laboratorio",
  exercise: "Ejercicio",
  project: "Proyecto",
  reading: "Lectura",
  mcq: "Quiz",
  true_false: "V/F",
  fill_blank: "Completar",
  short_answer: "Resp. corta",
  output_prediction: "Predicción",
  matching: "Emparejar",
  code: "Código",
};

const formatDate = (value?: string) => (value ? new Date(value).toLocaleDateString("es-CO") : "Sin registro");

const levelLabel: Record<string, string> = { beginner: "Principiante", intermediate: "Intermedio", advanced: "Avanzado" };
const formatLevel = (level?: string) => level ? (levelLabel[level] ?? level) : null;

const CourseInfo = () => {
  const { courseID = "" } = useParams();

  const { user, loading: authLoading } = useAuth();
  const [course, setCourse] = useState<GuidedCourse | null>(null);
  const [loadingCourse, setLoadingCourse] = useState(true);
  const [learningPath, setLearningPath] = useState<LearningPath | null>(null);
  const [modules, setModules] = useState<Module[]>([]);
  const [lessonsByModule, setLessonsByModule] = useState<Record<string, Lesson[]>>({});
  const [contentByLesson, setContentByLesson] = useState<Record<string, ContentItem[]>>({});
  const [monitorProfiles, setMonitorProfiles] = useState<PublicProfile[]>([]);
  const [upcomingSessions, setUpcomingSessions] = useState<MentoringSession[]>([]);
  const [courseMetadata, setCourseMetadata] = useState<CourseMetadata | null>(null);
  const [courseReviews, setCourseReviews] = useState<CourseReview[]>([]);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewHover, setReviewHover] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewSubmitted, setReviewSubmitted] = useState(false);
  const [expandedLessons, setExpandedLessons] = useState<Record<string, boolean>>({});
  const [progress, setProgress] = useState<CourseProgress | null>(null);
  const [enrollment, setEnrollment] = useState<CourseEnrollment | null>(null);
  const [loadingModules, setLoadingModules] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState("");

  useEffect(() => {
    if (!courseID) {
      setLoadingCourse(false);
      return;
    }
    const loadCourse = async () => {
      try {
        setLoadingCourse(true);
        const res = await fetch(`/api/guided-courses/${courseID}`, { credentials: "include" });
        if (!res.ok) {
          setCourse(null);
          return;
        }
        const payload = (await res.json()) as GuidedCourse;
        setCourse(payload);
        if (payload?.learningPathId) {
          const lpRes = await fetch(`/api/learning-paths/${payload.learningPathId}`, { credentials: "include" });
          if (lpRes.ok) setLearningPath((await lpRes.json()) as LearningPath);
          else setLearningPath(null);
        } else {
          setLearningPath(null);
        }
      } catch (err) {
        console.error("[CourseInfo] Failed to load course:", err);
        setCourse(null);
        setLearningPath(null);
      } finally {
        setLoadingCourse(false);
      }
    };
    loadCourse().catch(() => {});
  }, [courseID]);

  useEffect(() => {
    if (!courseID) return;
    const loadMetadata = async () => {
      try {
        const [metaRes, reviewsRes] = await Promise.all([
          fetch(`/api/public/courses/${courseID}/metadata`, { credentials: "include" }),
          fetch(`/api/public/courses/${courseID}/reviews`, { credentials: "include" }),
        ]);
        setCourseMetadata(metaRes.ok ? ((await metaRes.json()) ?? null) as CourseMetadata : null);
        setCourseReviews(reviewsRes.ok ? ((await reviewsRes.json()) ?? []) as CourseReview[] : []);
      } catch (err) {
        console.error("[CourseInfo] Failed to load metadata:", err);
        setCourseMetadata(null);
        setCourseReviews([]);
      }
    };
    loadMetadata().catch(() => {});
  }, [courseID]);

  useEffect(() => {
    if (!course?.moduleIds?.length) return;
    const moduleIds = course.moduleIds;
    const loadModules = async () => {
      setLoadingModules(true);
      try {
        const mods = await Promise.all(
          moduleIds.map(async (id) => {
            const res = await fetch(`/api/modules/${id}`, { credentials: "include" });
            if (!res.ok) return null;
            return (await res.json()) as Module;
          })
        );
        const orderedModules = mods.filter((m): m is Module => m !== null).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
        setModules(orderedModules);

        const moduleLessonsEntries = await Promise.all(
          orderedModules.map(async (moduleItem) => {
            const lessons = await Promise.all(
              (moduleItem.lessonIds ?? []).map(async (lessonID) => {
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
              (lesson.contentIds ?? []).map(async (contentID) => {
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

        const monitorsRes = await fetch(`/api/public/courses/${courseID}/monitors`, { credentials: "include" });
        setMonitorProfiles(monitorsRes.ok ? ((await monitorsRes.json()) ?? []) as PublicProfile[] : []);
      } catch (err) {
        console.error("[CourseInfo] Failed to load modules/lessons/content:", err);
        setModules([]);
        setLessonsByModule({});
        setContentByLesson({});
        setMonitorProfiles([]);
      } finally {
        setLoadingModules(false);
      }
    };
    loadModules().catch(() => {});
  }, [course?.moduleIds, courseID]);

  useEffect(() => {
    if (!courseID) return;
    const loadUpcomingSessions = async () => {
      try {
        const sessionsRes = await fetch(`/api/public/sessions?courseId=${encodeURIComponent(courseID)}`, { credentials: "include" });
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
      } catch (err) {
        console.error("[CourseInfo] Failed to load sessions:", err);
        setUpcomingSessions([]);
      }
    };
    loadUpcomingSessions().catch(() => {});
  }, [courseID]);

  const durationByKind: Record<string, number> = { video: 18, theory: 14, exercise: 25, lab: 55, exam: 35, project: 120, reading: 12, mcq: 8, true_false: 5, fill_blank: 7, short_answer: 8, output_prediction: 6, matching: 10, code: 25 };

  const contentItemsByModule: Array<{
    moduleId: string;
    moduleTitle: string;
    items: Array<TimelineItem & { minutes: number }>;
  }> = useMemo(() => {
    return modules.map((moduleItem) => {
      const items: Array<TimelineItem & { minutes: number }> = [];
      const lessons = lessonsByModule[moduleItem.id] || [];
      lessons.forEach((lesson) => {
        if (lesson.videoUrl) {
          items.push({
            id: `video-${lesson.id}`,
            moduleTitle: moduleItem.title,
            lessonTitle: lesson.title,
            title: lesson.title,
            kind: "video",
            uploadedAt: lesson.updatedAt || lesson.createdAt,
            minutes: durationByKind.video,
          });
        }
        (contentByLesson[lesson.id] || []).forEach((content) => {
          items.push({
            id: content.id,
            moduleTitle: moduleItem.title,
            lessonTitle: lesson.title,
            title: content.title,
            kind: content.type,
            uploadedAt: content.updatedAt || content.createdAt,
            minutes: durationByKind[content.type] || 0,
          });
        });
      });
      return { moduleId: moduleItem.id, moduleTitle: moduleItem.title, items };
    });
  }, [modules, lessonsByModule, contentByLesson]);

  const estimatedTotalMinutes = useMemo(() => {
    return contentItemsByModule.reduce((acc, mod) => {
      return acc + mod.items.reduce((sum, item) => sum + (item.minutes || 0), 0);
    }, 0);
  }, [contentItemsByModule]);

  const hasRealContent = contentItemsByModule.some((m) => m.items.length > 0);

  const hasRealRating = courseMetadata?.ratingCount && courseMetadata.ratingCount > 0;
  const courseRating = hasRealRating && courseMetadata ? courseMetadata.ratingAverage : 0;
  const ratingCount = courseMetadata?.ratingCount ?? 0;

  useEffect(() => {
    if (!user || !course) return;
    const loadProgress = async () => {
      try {
        const res = await fetch(`/api/progress/courses/${course.id}`, { credentials: "include" });
        if (!res.ok) {
          setProgress(null);
          return;
        }
        setProgress(await res.json());
      } catch (err) {
        console.error("[CourseInfo] Failed to load progress:", err);
        setProgress(null);
      }
    };
    loadProgress().catch(() => {});
  }, [user, course]);

  useEffect(() => {
    if (!user || !course?.id) return;
    const loadEnrollment = async () => {
      try {
        const res = await fetch(`/api/courses/${course.id}/enrollment`, { credentials: "include" });
        if (!res.ok) {
          setEnrollment(null);
          return;
        }
        const payload = (await res.json()) as CourseEnrollment;
        setEnrollment(payload);
      } catch (err) {
        console.error("[CourseInfo] Failed to load enrollment:", err);
        setEnrollment(null);
      }
    };
    loadEnrollment().catch(() => {});
  }, [user, course?.id]);

  const onEnroll = async () => {
    if (!user || !course?.id) return;
    setEnrolling(true);
    setEnrollError("");
    try {
      const res = await fetch(`/api/courses/${course.id}/enroll`, { method: "POST", credentials: "include", headers: { ...csrfHeaders() } });
      if (res.ok) {
        const payload = (await res.json()) as CourseEnrollment;
        setEnrollment(payload);
      } else {
        const body = await res.json().catch(() => ({}));
        setEnrollError(body.error || "No se pudo inscribir. Verifica tu plan.");
      }
    } catch {
      setEnrollError("Error de conexión al inscribir.");
    } finally {
      setEnrolling(false);
    }
  };

  // Pre-fill review form if the user already has a review for this course
  useEffect(() => {
    if (!user || courseReviews.length === 0) return;
    const existing = courseReviews.find((r) => r.userId === user.id);
    if (existing) {
      setReviewRating(existing.rating);
      setReviewComment(existing.comment);
    }
  }, [courseReviews, user]);

  const onSubmitReview = async () => {
    if (!user || !courseID || !reviewComment.trim() || reviewRating < 1) return;
    setReviewSaving(true);
    setReviewError("");
    try {
      const res = await fetch(`/api/courses/${courseID}/reviews`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment.trim() }),
      });
      if (res.ok) {
        setReviewSubmitted(true);
        // cache: "no-store" bypasses the server's Cache-Control: public, max-age=300
        // so the new review is visible immediately after posting.
        const reviewsRes = await fetch(`/api/public/courses/${courseID}/reviews`, { credentials: "include", cache: "no-store" });
        if (reviewsRes.ok) setCourseReviews((await reviewsRes.json()) as CourseReview[]);
        const metaRes = await fetch(`/api/public/courses/${courseID}/metadata`, { credentials: "include", cache: "no-store" });
        if (metaRes.ok) setCourseMetadata((await metaRes.json()) as CourseMetadata);
      } else {
        const body = await res.json().catch(() => ({})) as { error?: string };
        setReviewError(body.error || `Error ${res.status} al publicar reseña`);
      }
    } catch {
      setReviewError("Error de conexión. Intenta de nuevo.");
    } finally {
      setReviewSaving(false);
    }
  };


  if (!authLoading && !loadingCourse && !course) {
    return (
      <div className="bn-page">
        <PlatformHeader user={user} />
        <main className="bn-container py-10">
          <Card className="border-border/60 bg-card/40">
            <CardHeader>
              <CardTitle className="text-foreground">Curso no encontrado</CardTitle>
              <CardDescription>Este curso no existe o no está disponible.</CardDescription>
            </CardHeader>
            <CardFooter>
              <Button asChild><Link to="/courses">Volver</Link></Button>
            </CardFooter>
          </Card>
        </main>
        <LandingFooter />
      </div>
    );
  }

  if (authLoading || loadingCourse) {
    return <CourseInfoSkeleton />;
  }

  const enrollmentStatus = enrollment?.status;
  const isCompleted = enrollmentStatus === "completed" || progress?.completed;
  const isEnrolled = enrollmentStatus === "enrolled" || enrollmentStatus === "completed";
  const myReview = user ? courseReviews.find((r) => r.userId === user.id) : undefined;

  return (
    <div className="bn-page">
      <PlatformHeader user={user} />
      <main className="bn-container py-8 md:py-10">
        <div className="mb-4">
          <Button asChild variant="ghost" className="h-9 px-2 text-muted-foreground hover:bg-muted/50">
            <Link to="/courses">← Volver</Link>
          </Button>
        </div>
        <section className="mb-8 grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
          <div className="rounded-3xl border border-border/40 bg-gradient-to-br from-background via-background to-primary/5 p-5 md:p-6">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Curso</p>
            <div className="mt-2 flex flex-col gap-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold text-foreground md:text-3xl">{course?.title}</h1>
                  <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{course?.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  {!user ? (
                    <Button asChild className="h-10 px-4">
                      <Link to="/register">Inscribirme</Link>
                    </Button>
                  ) : isCompleted ? (
                    <Button asChild className="h-10 px-4 bg-emerald-600 hover:bg-emerald-700 text-white">
                      <Link to={`/courses/${course.id}`}>
                        <CheckCircle2 className="mr-2 h-4 w-4" />
                        Revisar curso
                      </Link>
                    </Button>
                  ) : isEnrolled ? (
                    <Button asChild className="h-10 px-4" variant="secondary">
                      <Link to={`/courses/${course.id}`}>Ir al curso &rarr;</Link>
                    </Button>
                  ) : (
                    <div className="flex flex-col items-end gap-1">
                      <Button className="h-10 px-4" onClick={onEnroll} disabled={enrolling}>
                        {enrolling ? "Inscribiendo..." : "Inscribirme"}
                      </Button>
                      {enrollError && <p className="text-xs text-destructive">{enrollError}</p>}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1 text-foreground">
                  <Star className="h-4 w-4 text-primary" />{" "}
                  {hasRealRating ? `${courseRating.toFixed(1)} (${ratingCount})` : "Sin calificaciones"}
                </span>
                {formatLevel(learningPath?.level) ? (
                  <span className="inline-flex items-center gap-1">
                    <span className="text-muted-foreground/60">•</span>
                    <GraduationCap className="h-4 w-4 text-primary" />{" "}
                    <span className="text-foreground">Nivel: {formatLevel(learningPath?.level)}</span>
                  </span>
                ) : null}
                {(courseMetadata?.estimatedDurationHours && courseMetadata.estimatedDurationHours > 0) || estimatedTotalMinutes > 0 ? (
                  <span className="inline-flex items-center gap-1">
                    <span className="text-muted-foreground/60">•</span>
                    <Clock3 className="h-4 w-4 text-primary" />{" "}
                    <span className="text-foreground">
                      {courseMetadata?.estimatedDurationHours && courseMetadata.estimatedDurationHours > 0
                        ? `${courseMetadata.estimatedDurationHours} h`
                        : `${Math.round(estimatedTotalMinutes / 60)} h`}
                    </span>
                  </span>
                ) : null}
              </div>

            </div>
          </div>

          <aside className="space-y-3">
            <Card className="border-border/60 bg-card/30">
              <CardHeader className="space-y-3 pb-3">
                {monitorProfiles.length > 0 ? (
                  <div>
                    <p className="mb-2 text-xs uppercase tracking-[0.14em] text-muted-foreground">Monitores</p>
                    <div className="flex flex-wrap gap-2">
                      {monitorProfiles.map((monitor) => (
                        <Link
                          key={monitor.id}
                          to={`/profiles/${monitor.username}`}
                          className="inline-flex items-center gap-2 rounded-full border border-border/40 bg-background/55 px-2.5 py-1 transition-colors hover:bg-primary/10 hover:border-primary/30"
                        >
                          <RetroAvatar avatarPreset={monitor.avatarPreset} className="h-6 w-6" />
                          <span className="text-xs text-foreground">{monitor.name || monitor.username}</span>
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">Monitores asignados en carga inicial.</p>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={course?.requiresPlan === "guiado" ? "default" : "outline"} className="gap-1">
                    {course?.requiresPlan === "guiado" ? <Crown className="h-3.5 w-3.5" /> : <BookOpen className="h-3.5 w-3.5" />}
                    {course?.requiresPlan === "guiado" ? "Premium" : "Base"}
                  </Badge>
                  <Badge variant="outline">{course?.moduleCount} módulos</Badge>
                </div>
                {user && isEnrolled && isCompleted ? (
                  <div className="inline-flex items-center gap-2 text-xs text-emerald-600">
                    <CheckCircle2 className="h-4 w-4" />
                    Completado
                  </div>
                ) : user && isEnrolled && progress ? (
                  <div className="inline-flex items-center gap-2 text-xs text-primary">
                    <CheckCircle2 className="h-4 w-4" />
                    En progreso
                  </div>
                ) : user && !isEnrolled ? (
                  <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                    <BookOpen className="h-4 w-4" />
                    Inscríbete para empezar el curso.
                  </div>
                ) : !user ? (
                  <div className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                    <BookOpen className="h-4 w-4" />
                    Inicia sesión para inscribirte.
                  </div>
                ) : null}
              </CardHeader>
            </Card>
          </aside>
        </section>

        <section className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
          <Card className="border-border/60 bg-card/30">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Contenido</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 pt-0">
              {loadingModules ? (
                <div className="space-y-2 py-2">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <Skeleton key={index} className="h-4 w-full rounded-md" />
                  ))}
                </div>
              ) : !hasRealContent ? (
                <p className="text-sm text-muted-foreground py-2">El contenido detallado estará disponible pronto.</p>
              ) : (
                <div className="space-y-4">
                  {contentItemsByModule.map((mod) => {
                    if (!mod.items.length) return null;
                    return (
                    <div key={mod.moduleId} className="rounded-2xl border border-border/35 bg-background/40 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold text-foreground">{mod.moduleTitle}</p>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-auto border-0 px-1 py-0 text-xs font-medium text-muted-foreground/70 hover:bg-transparent hover:text-muted-foreground"
                          onClick={() => setExpandedLessons((prev) => ({ ...prev, [mod.moduleId]: !prev[mod.moduleId] }))}
                        >
                          {expandedLessons[mod.moduleId] ? "Mostrar menos" : "Mostrar más"}
                        </Button>
                      </div>
                      {expandedLessons[mod.moduleId] ? (
                        <div className="mt-3 space-y-2">
                          {mod.items.map((item) => (
                            <div key={item.id} className="flex items-start justify-between gap-3 rounded-lg border border-border/20 bg-background/55 px-3 py-2">
                              <div>
                                <p className="text-sm text-foreground">{item.title}</p>
                                <p className="text-xs text-muted-foreground">{contentKindLabel[item.kind]}</p>
                              </div>
                              <span className="text-xs text-muted-foreground whitespace-nowrap">{item.minutes} min</span>
                            </div>
                          ))}
                        </div>
                      ) : null}
                    </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            {course?.videoUrl && (
              <Card className="border-border/60 bg-card/30 overflow-hidden">
                <div className="aspect-video w-full">
                  <iframe
                    className="h-full w-full border-0"
                    src={course.videoUrl.replace("watch?v=", "embed/")}
                    title="Video de introducción"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              </Card>
            )}

            <Card className="border-border/60 bg-card/30">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Qué aprenderás</CardTitle>
                <CardDescription>Lo que obtendrás al completar este curso.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                {courseMetadata?.whatYouWillLearn?.length ? (
                  courseMetadata.whatYouWillLearn.map((item) => (
                    <p key={item} className="flex items-start gap-2 text-sm text-muted-foreground">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-primary" /> <span>{item}</span>
                    </p>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">Próximamente.</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/30">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Habilidades</CardTitle>
                <CardDescription>Lo que te llevas al terminar.</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2 pt-0">
                {courseMetadata?.skills?.length ? (
                  courseMetadata.skills.map((skill) => (
                    <Badge key={skill} variant="outline" className="bg-primary/15 text-primary border-primary/30">
                      {skill}
                    </Badge>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground">Próximamente.</p>
                )}
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/30">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Reseñas destacadas</CardTitle>
                <CardDescription>Comentarios y calificaciones.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 pt-0">
                {courseReviews.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aún no hay reseñas para este curso.</p>
                ) : (
                  courseReviews.map((review) => (
                  <div key={review.id} className="rounded-xl border border-border/30 bg-background/45 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-2">
                        <RetroAvatar avatarPreset={2} className="h-7 w-7" />
                        <p className="text-sm font-medium text-foreground">{review.userName}</p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        <Star className="h-3.5 w-3.5 text-primary" />
                        {review.rating.toFixed(1)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{review.comment}</p>
                  </div>
                ))
                )}
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/30">
              <CardHeader className="pb-3">
                <CardTitle className="inline-flex items-center gap-2 text-base">
                  <CalendarClock className="h-4 w-4 text-primary" /> Próximas monitorías
                </CardTitle>
                <CardDescription>Agenda pública.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 pt-0">
                {upcomingSessions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aún no hay monitorías programadas para este curso.</p>
                ) : (
                  upcomingSessions.map((session) => (
                    <div key={session.id} className="rounded-xl border border-border/30 bg-background/45 px-3 py-2">
                      <p className="text-sm font-medium text-foreground">{session.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {session.monitorName} · {new Date(session.scheduledAt).toLocaleString("es-CO")} · {session.durationMinutes} min
                      </p>
                      <p className="text-[11px] uppercase tracking-wide text-primary">
                        {session.platform} · {session.status}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {user && isCompleted ? (
              <Card className="border-border/60 bg-card/30">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">
                    {myReview && !reviewSubmitted ? "Tu reseña" : "Reseña final de curso"}
                  </CardTitle>
                  <CardDescription>
                    {myReview && !reviewSubmitted
                      ? "Ya publicaste una reseña. Puedes editarla abajo."
                      : "Disponible cuando completas el curso para mantener feedback fiel."}
                  </CardDescription>
                </CardHeader>
                {reviewSubmitted ? (
                  <CardContent className="pt-0">
                    <p className="text-sm text-muted-foreground">
                      ✓ Reseña publicada. Gracias por tu feedback.
                    </p>
                  </CardContent>
                ) : (
                  <CardContent className="space-y-4 pt-0">
                    <div className="space-y-1.5">
                      <Label className="text-sm font-medium">Calificación</Label>
                      <div className="flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-6 w-6 cursor-pointer transition-colors ${
                              (reviewHover || reviewRating) >= star
                                ? "fill-yellow-400 text-yellow-400"
                                : "text-muted-foreground/30 hover:text-yellow-300"
                            }`}
                            onClick={() => setReviewRating(star)}
                            onMouseEnter={() => setReviewHover(star)}
                            onMouseLeave={() => setReviewHover(0)}
                          />
                        ))}
                        {reviewRating === 0 && (
                          <span className="ml-2 text-xs text-muted-foreground">Selecciona una calificación</span>
                        )}
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="review-comment" className="text-sm font-medium">
                        Comentario
                      </Label>
                      <Textarea
                        id="review-comment"
                        value={reviewComment}
                        onChange={(event) => setReviewComment(event.target.value)}
                        placeholder="Comparte tu experiencia final del curso..."
                        className="min-h-24 resize-none"
                      />
                    </div>
                    {reviewError && (
                      <p className="text-sm text-destructive">{reviewError}</p>
                    )}
                    <div>
                      <Button size="sm" onClick={onSubmitReview} disabled={reviewSaving || !reviewComment.trim() || reviewRating < 1}>
                        {reviewSaving ? "Guardando..." : myReview ? "Actualizar reseña" : "Publicar reseña"}
                      </Button>
                    </div>
                  </CardContent>
                )}
              </Card>
            ) : null}
          </div>
        </section>
      </main>
      <LandingFooter />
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
      <LandingFooter />
    </div>
  );
};

export default CourseInfo;
