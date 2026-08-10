import { useEffect, useMemo, useState, FormEvent } from "react";
import { csrfHeaders } from "@/lib/csrf";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  ClipboardCheck,
  Flame,
  GraduationCap,
  ShieldAlert,
  ShoppingBag,
  Trophy,
  Users,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import RetroAvatar from "@/components/profile/RetroAvatar";
import { EmptyState } from "@/components/ui/EmptyState";
import { StyledSelect } from "@/components/ui/StyledSelect";
import { cn } from "@/lib/utils";

const API_URL = "/api";

type SessionUser = {
  id: string;
  name: string;
  username: string;
  role: string;
  plan: string;
  avatarPreset?: number;
  equippedIcon?: string;
  equippedFrame?: string;
  planExpiresAt?: string;
};

const calculateDaysRemaining = (expiresAt?: string) => {
  if (!expiresAt) return null;
  const days = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return days > 0 ? days : 0;
};

type ProgressMe = {
  globalXp: number;
  level: number;
  streak: number;
  achievements: string[];
};

type CourseProgress = {
  courseId: string;
  completed: boolean;
  updatedAt: string;
};

type RankingEntry = {
  rank: number;
  userId: string;
  name: string;
  username: string;
  avatarPreset: number;
  globalXp: number;
};

type ShopItem = {
  id: string;
  name: string;
  xpPrice: number;
};

type ShopState = {
  xp: number;
  items: ShopItem[];
  unlockedItems: string[];
};

type ActivityEvent = {
  id: string;
  action: string;
  entityId: string;
  meta?: Record<string, string>;
  createdAt: string;
};

type ReviewTicket = {
  ticketId: string;
  source: string;
  topic: string;
  createdAt: string;
};

type ReportHistoryItem = {
  id: string;
  reason: string;
  status: "open" | "resolved" | "dismissed";
  createdAt: string;
};

type LiveRoom = {
  roomId: string;
  title: string;
  topic: string;
  participantCount: number;
  updatedAt: string;
};

type ProposalTarget = "learning_path" | "guided_course" | "module" | "lesson" | "content";
type ProposalOperation = "create" | "update" | "delete" | "rollout";
type ContentKind = "exercise" | "lab" | "exam" | "project";

type ContentProposal = {
  id: string;
  operation: ProposalOperation;
  entityId: string;
  target: ProposalTarget;
  title: string;
  summary: string;
  status: "pending" | "approved" | "rejected";
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
};

const describeAction = (
  item: ActivityEvent,
  courseTitleByID: Map<string, string>,
  contentTitleByID: Map<string, string>,
) => {
  if (item.action === "save_course_progress") {
	const courseTitle = courseTitleByID.get(item.entityId) || item.entityId;
	return `Actualizaste avance en ${courseTitle}`;
  }
  if (item.action === "submit_content") {
	const labTitle = contentTitleByID.get(item.entityId) || item.entityId;
	return `Completaste laboratorio ${labTitle}`;
  }
  if (item.action === "create_post") {
    return "Publicaste un hilo en comunidad";
  }
  if (item.action === "create_reply") {
    return "Participaste en un hilo de comunidad";
  }
  if (item.action === "verify_reply") {
    return "Verificaste un mensaje como monitor";
  }
  if (item.action === "award_course_activity_xp") {
    const activityXP = Number(item.meta?.activityXpAwarded || "0");
    const readXP = Number(item.meta?.readXpAwarded || "0");
    if (activityXP > 0 && readXP > 0) {
      return "Ganaste XP por actividades y avance de lectura";
    }
    if (activityXP > 0) {
      return "Ganaste XP por completar actividades";
    }
    if (readXP > 0) {
      return "Ganaste XP por progreso de lectura";
    }
    return "Ganaste XP por avance en curso";
  }
  if (item.action === "community_speak_thread_xp") {
    return "Ganaste XP por hablar en hilos";
  }
  if (item.action === "verified_monitor_comment_xp") {
    return "Ganaste XP por mensaje verificado por monitor";
  }
  if (item.action === "live_attendance_25m_xp") {
    return "Ganaste XP por asistir más de 25 min a monitoría";
  }
  if (item.action === "unlock_shop_item") {
    return "Desbloqueaste un cosmético en la tienda";
  }
  if (item.action === "client_error") {
    const msg = item.meta?.message;
    if (msg) {
      return `Error interno: ${msg}`;
    }
    return "Error interno del sistema";
  }
  return item.action.split("_").join(" ");
};

const getAwardedXP = (item: ActivityEvent) => {
  if (item.action === "award_course_activity_xp") {
    const activityXP = Number(item.meta?.activityXpAwarded || "0");
    const readXP = Number(item.meta?.readXpAwarded || "0");
    return activityXP + readXP;
  }
  if (item.action === "community_speak_thread_xp") {
    return Number(item.meta?.xpAwarded || "0");
  }
  if (item.action === "verified_monitor_comment_xp") {
    return Number(item.meta?.xpAwarded || "0");
  }
  if (item.action === "live_attendance_25m_xp") {
    return Number(item.meta?.xpAwarded || "0");
  }
  return Number(item.meta?.xpAwarded || "0");
};

const formatDate = (value: string) => new Date(value).toLocaleString("es-CO");

const proposalTargetLabel: Record<ProposalTarget, string> = {
  learning_path: "Ruta",
  guided_course: "Curso guiado",
  module: "Modulo",
  lesson: "Leccion",
  content: "Contenido",
};

const proposalOperationLabel: Record<ProposalOperation, string> = {
  create: "Crear",
  update: "Editar",
  delete: "Borrar",
  rollout: "Rollout",
};

const proposalStatusLabel: Record<ContentProposal["status"], string> = {
  pending: "Pendiente",
  approved: "Aprobada",
  rejected: "Rechazada",
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();

  const [loading, setLoading] = useState(true);
  const [courseTitleByID, setCourseTitleByID] = useState<Map<string, string>>(new Map());
  const [contentTitleByID, setContentTitleByID] = useState<Map<string, string>>(new Map());

  const [progressMe, setProgressMe] = useState<ProgressMe | null>(null);
  const [courseProgress, setCourseProgress] = useState<CourseProgress[]>([]);
  const [communityPostCount, setCommunityPostCount] = useState(0);
  const [rankingPreview, setRankingPreview] = useState<RankingEntry[]>([]);
  const [shopState, setShopState] = useState<ShopState | null>(null);
  const [activityFeed, setActivityFeed] = useState<ActivityEvent[]>([]);

  const [reviewQueue, setReviewQueue] = useState<ReviewTicket[]>([]);
  const [reportHistory, setReportHistory] = useState<ReportHistoryItem[]>([]);
  const [liveRooms, setLiveRooms] = useState<LiveRoom[]>([]);
  const [proposalBusy, setProposalBusy] = useState(false);
  const [proposalError, setProposalError] = useState("");
  const [proposalSuccess, setProposalSuccess] = useState("");
  const [proposalHistory, setProposalHistory] = useState<ContentProposal[]>([]);
  const [proposalForm, setProposalForm] = useState({
    operation: "create" as ProposalOperation,
    target: "guided_course" as ProposalTarget,
    entityId: "",
    entityTitle: "",
    summary: "",
    videoUrl: "",
    monitorIds: "",
    contentType: "exercise" as ContentKind,
  });

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate("/login"); return; }
    if (user.role === "admin") {
      navigate("/admin/dashboard", { replace: true });
      return;
    }
    if (user.role === "instructor") {
      navigate("/monitor/dashboard", { replace: true });
      return;
    }

    const loadDashboardData = async () => {
      const fetcher = async (url: string) => {
        try {
          const res = await fetch(url, { method: "GET", credentials: "include" });
          return { ok: res.ok, data: res.ok ? await res.json() : null };
        } catch {
          return { ok: false, data: null };
        }
      };

      try {
        const [progress, courseProgress, posts, rankings, shop, activity] = await Promise.all([
          fetcher(`${API_URL}/progress/me`),
          fetcher(`${API_URL}/progress/courses`),
          fetcher(`${API_URL}/community/posts`),
          fetcher(`${API_URL}/progress/rankings?limit=6`),
          fetcher(`${API_URL}/shop/me`),
          fetcher(`${API_URL}/progress/activity/me?limit=8`),
        ]);

        if (progress.ok && progress.data) setProgressMe(progress.data as ProgressMe);
        if (courseProgress.ok && courseProgress.data) setCourseProgress(courseProgress.data as CourseProgress[]);
        if (posts.ok && posts.data) setCommunityPostCount((posts.data as Array<{ id: string }>).length);
        if (rankings.ok && rankings.data) setRankingPreview(rankings.data as RankingEntry[]);
        if (shop.ok && shop.data) setShopState(shop.data as ShopState);
        if (activity.ok && activity.data) setActivityFeed(activity.data as ActivityEvent[]);
      } catch (err) {
        console.error("[Dashboard] Failed to load dashboard data:", err);
      } finally {
        setLoading(false);
      }
    };

    void loadDashboardData();
  }, [navigate, user, authLoading]);

  useEffect(() => {
    const loadCatalogTitles = async () => {
      try {
        const [gcRes, lpRes] = await Promise.all([
          fetch(`${API_URL}/guided-courses`, { method: "GET", credentials: "include" }),
          fetch(`${API_URL}/learning-paths`, { method: "GET", credentials: "include" })
        ]);

        const newMap = new Map<string, string>();

        if (gcRes.ok) {
          const gcData = (await gcRes.json()) as { items: Array<{ id: string; title: string }> };
          (gcData.items || []).forEach((item) => newMap.set(item.id, item.title));
        }

        if (lpRes.ok) {
          const lpData = (await lpRes.json()) as { items: Array<{ id: string; title: string }> };
          (lpData.items || []).forEach((item) => newMap.set(item.id, item.title));
        }

        setCourseTitleByID(newMap);
      } catch {
        // Leave the map empty if the catalog endpoint is unavailable.
      }
    };

    void loadCatalogTitles();
  }, []);

  const parseMonitorIDs = (raw: string) =>
    Array.from(new Set(raw.split(",").map((item) => item.trim()).filter(Boolean)));

  const buildProposalPayload = () => {
    const entityID = proposalForm.entityId.trim();
    const entityTitle = proposalForm.entityTitle.trim();
    const summary = proposalForm.summary.trim();
    const monitorIDs = parseMonitorIDs(proposalForm.monitorIds);

    if (!entityID || !entityTitle || summary.length < 12) {
      return null;
    }

    const needsMonitorAssociation = proposalForm.operation !== "delete"
      && (proposalForm.target === "lesson" || proposalForm.target === "content");
    if (needsMonitorAssociation && monitorIDs.length === 0) {
      return null;
    }

    const base = {
      operation: proposalForm.operation,
      entityId: entityID,
      target: proposalForm.target,
      title: `Solicitud LMS ${proposalOperationLabel[proposalForm.operation]} ${proposalTargetLabel[proposalForm.target]}: ${entityTitle}`,
      summary,
    };

    if (proposalForm.operation === "delete") {
      return base;
    }

    if (proposalForm.target === "learning_path") {
      return {
        ...base,
        learningPath: {
          id: entityID,
          slug: entityID,
          domain: "compilers",
          title: entityTitle,
          description: summary,
          level: "intermediate",
          moduleIds: [],
        },
      };
    }

    if (proposalForm.target === "guided_course") {
      return {
        ...base,
        guidedCourse: {
          id: entityID,
          learningPathId: "lp-compilers",
          title: entityTitle,
          description: summary,
          videoUrl: proposalForm.videoUrl.trim(),
          requiresPlan: "pro",
          moduleIds: [],
        },
      };
    }

    if (proposalForm.target === "module") {
      return {
        ...base,
        module: {
          id: entityID,
          learningPathId: "lp-compilers",
          title: entityTitle,
          order: 1,
          lessonIds: [],
        },
      };
    }

    if (proposalForm.target === "lesson") {
      return {
        ...base,
        lesson: {
          id: entityID,
          moduleId: "mod-comp-lex",
          title: entityTitle,
          summary,
          theory: summary,
          videoUrl: proposalForm.videoUrl.trim(),
          monitorIds: monitorIDs,
          contentIds: [],
        },
      };
    }

    return {
      ...base,
      content: {
        id: entityID,
        lessonId: "lesson-comp-lex-1",
        type: proposalForm.contentType,
        title: entityTitle,
        statement: summary,
        language: "python",
        monitorIds: monitorIDs,
        testCases: [],
        xpReward: 80,
      },
    };
  };

  const onSubmitProposal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setProposalError("");
    setProposalSuccess("");

    const payload = buildProposalPayload();
    if (!payload) {
      setProposalError("Completa ID, titulo, resumen (minimo 12) y monitor asociado cuando edites lecciones o contenido.");
      return;
    }

    setProposalBusy(true);
    try {
      const response = await fetch(`${API_URL}/instructor/proposals`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setProposalError("No fue posible enviar la solicitud LMS.");
        return;
      }

      const mineResponse = await fetch(`${API_URL}/instructor/proposals/mine?status=all`, {
        method: "GET",
        credentials: "include",
      });
      if (mineResponse.ok) {
        const minePayload = (await mineResponse.json()) as ContentProposal[];
        setProposalHistory(minePayload || []);
      }

      setProposalSuccess("Solicitud LMS enviada para aprobacion de admin.");
      setProposalForm((current) => ({ ...current, entityId: "", entityTitle: "", summary: "", videoUrl: "", monitorIds: "" }));
    } finally {
      setProposalBusy(false);
    }
  };

  const completedCourses = courseProgress.filter((item) => item.completed).length;
  const activeCourses = Math.max(0, courseProgress.length - completedCourses);
  const courseCompletionRate = courseProgress.length > 0
    ? Math.round((completedCourses / courseProgress.length) * 100)
    : 0;

  const myRank = useMemo(
    () => rankingPreview.find((item) => item.userId === user?.id)?.rank || null,
    [rankingPreview, user?.id],
  );

  const nextUnlock = useMemo(() => {
    if (!shopState || !shopState.items) {
      return null;
    }

    const unlockedItems = shopState.unlockedItems || [];
    return [...shopState.items]
      .filter((item) => !unlockedItems.includes(item.id))
      .sort((a, b) => a.xpPrice - b.xpPrice)[0] || null;
  }, [shopState]);

  const isMonitor = user?.role === "instructor" || user?.role === "admin";
  const reportTicketsOpen = useMemo(
    () => reviewQueue.filter((item) => item.source === "community-report").length,
    [reviewQueue],
  );
  const reportsResolved = useMemo(
    () => reportHistory.filter((item) => item.status === "resolved").length,
    [reportHistory],
  );
  const reportsDismissed = useMemo(
    () => reportHistory.filter((item) => item.status === "dismissed").length,
    [reportHistory],
  );

  if (authLoading || loading) {
    return (
        <div className="bn-page flex items-center justify-center min-h-screen">
          <Skeleton className="h-12 w-12 rounded-full" />
        </div>
    );
  }

  return (
    <div className={cn("bn-page min-h-screen", isMonitor ? "bg-[#fcfbf9]" : "bg-background")}>
      <main className="bn-container py-8 md:py-10">
        {isMonitor ? (
          <section className="bn-hero-block mb-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                <GraduationCap className="h-3.5 w-3.5" /> Panel monitorias y revision
              </p>
              <h1 className="text-3xl font-bold font-serif leading-tight md:text-5xl">
                Hola {user?.name || user?.username || "monitor"}, enfoca tus sesiones y revisiones académicas.
              </h1>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-background/45 p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Tickets abiertos</p>
                  <p className="mt-1 text-2xl font-bold text-foreground">{reviewQueue.length}</p>
                </div>

                <div className="rounded-2xl bg-background/45 p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Salas activas</p>
                  <p className="mt-1 text-2xl font-bold text-foreground">{liveRooms.length}</p>
                </div>
              </div>
            </div>

            <aside className="rounded-2xl border border-border/35 bg-background/40 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Operacion del dia</p>
              <div className="mt-4 space-y-3">
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                  <ShieldAlert className="h-4 w-4" /> Reportes comunitarios: {reportTicketsOpen}
                </p>
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <ClipboardCheck className="h-4 w-4 text-primary" /> Resueltos: {reportsResolved} · Descartados: {reportsDismissed}
                </p>
                <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <Video className="h-4 w-4 text-primary" /> Entra a monitorias para audio, video y moderacion.
                </p>
              </div>

              <div className="mt-5 grid gap-2">
                <Button asChild>
                  <Link to="/live/monitorias" className="gap-2">Abrir monitorias <ArrowRight className="h-4 w-4" /></Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link to="/monitor/dashboard">Revisar cola de revision</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/monitor/dashboard">Ver panel operativo monitor</Link>
                </Button>
              </div>
            </aside>
          </section>
        ) : (
          <section className="bn-hero-block mb-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                <GraduationCap className="h-3.5 w-3.5" /> Progreso
              </p>
              <h1 className="text-3xl font-bold leading-tight md:text-5xl">
                Hola {user?.name || user?.username || "estudiante"}, tu avance va en serio.
              </h1>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-background/45 p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">XP global</p>
                  <p className="mt-1 text-2xl font-bold text-foreground">{progressMe?.globalXp || 0}</p>
                </div>
                <div className="rounded-2xl bg-background/45 p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Nivel</p>
                  <p className="mt-1 text-2xl font-bold text-foreground">{progressMe?.level || 1}</p>
                </div>
                <div className="rounded-2xl bg-background/45 p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Racha</p>
                  <p className="mt-1 flex items-center gap-1.5 text-2xl font-bold text-foreground">
                    <Flame className="h-5 w-5 text-orange-500" />
                    {progressMe?.streak || 0}d
                  </p>
                </div>
              </div>
            </div>

            <aside className="rounded-2xl border border-border/35 bg-background/40 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Momentum</p>
              <div className="mt-4 space-y-3">
                <p className="flex items-center gap-2 text-sm text-foreground">
                  <Trophy className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-primary">Ranking actual:</span>
                  <span className="font-normal">{myRank ? `#${myRank}` : "Sin posición"}</span>
                </p>
                <p className="flex items-center gap-2 text-sm text-foreground">
                  <Users className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-primary">Publicaciones visibles:</span>
                  <span className="font-normal">{communityPostCount}</span>
                </p>
                <p className="flex items-center gap-2 text-sm text-foreground">
                  <ShoppingBag className="h-4 w-4 text-primary" />
                  <span className="font-semibold text-primary">XP en tienda:</span>
                  <span className="font-normal">{shopState?.xp || 0}</span>
                </p>
              </div>

              {nextUnlock ? (
                <div className="mt-5 rounded-xl bg-primary/10 p-3">
                  <p className="text-xs uppercase tracking-wide text-primary">Siguiente desbloqueo</p>
                  <p className="mt-1 text-sm font-semibold text-foreground">{nextUnlock.name}</p>
                  <p className="text-xs text-muted-foreground">Costo: {nextUnlock.xpPrice} XP</p>
                </div>
              ) : null}

              <div className="mt-5 grid gap-2">
                <Button asChild>
                  <Link to="/courses" className="gap-2">Retomar ruta <ArrowRight className="h-4 w-4" /></Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link to="/shop">Abrir tienda</Link>
                </Button>
              </div>
            </aside>
          </section>
        )}

        {loading ? (
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-4">
              <Skeleton className="mb-3 h-6 w-44 rounded-md" />
              <Skeleton className="mb-4 h-4 w-3/5 rounded-md" />
              <Skeleton className="h-24 w-full rounded-xl" />
            </div>
            <div className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-8">
              <Skeleton className="mb-4 h-6 w-52 rounded-md" />
              <div className="grid gap-3 md:grid-cols-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="rounded-xl bg-background/50 p-4">
                    <Skeleton className="mb-3 h-4 w-5/6 rounded-md" />
                    <Skeleton className="mb-2 h-4 w-2/3 rounded-md" />
                    <Skeleton className="h-4 w-1/2 rounded-md" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <section className="grid gap-5 lg:grid-cols-12">
            {isMonitor ? (
              <>
                <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-7">
                  <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                    <ShieldAlert className="h-5 w-5 text-primary" /> Cola de revision
                  </h2>
                  {reviewQueue.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No hay tickets pendientes por ahora.</p>
                  ) : (
                    <div className="space-y-2">
                      {reviewQueue.map((item) => (
                        <div key={item.ticketId} className="rounded-xl bg-background/50 px-3 py-2">
                          <p className="text-sm font-semibold text-foreground">{item.topic}</p>
                          <p className="text-xs text-muted-foreground">
                            {item.source} · {formatDate(item.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  <Button asChild variant="secondary" className="mt-4 w-full">
                    <Link to="/monitor/dashboard">Abrir flujo de revision</Link>
                  </Button>
                </article>

                <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-5">
                  <h2 className="mb-4 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                    <Video className="h-5 w-5 text-primary" /> Salas activas
                  </h2>
                  {liveRooms.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No hay salas activas en este momento.</p>
                  ) : (
                    <div className="space-y-3">
                      {liveRooms.slice(0, 5).map((room) => (
                        <div key={room.roomId} className="rounded-xl bg-background/50 p-3">
                          <p className="text-sm font-semibold text-foreground">{room.title}</p>
                          <p className="text-xs text-muted-foreground">{room.topic}</p>
                          <p className="mt-1 text-xs text-primary">{room.participantCount} participantes</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <Button asChild className="mt-4 w-full">
                    <Link to="/live/monitorias">Ir al panel en vivo</Link>
                  </Button>
                </article>

                <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-7">
                  <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                    <ClipboardCheck className="h-5 w-5 text-primary" /> Historial de reportes
                  </h2>
                  {reportHistory.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Sin historial en los ultimos 30 dias.</p>
                  ) : (
                    <div className="space-y-2">
                      {reportHistory.map((item) => (
                        <div key={item.id} className="rounded-xl bg-background/50 px-3 py-2">
                          <p className="text-sm text-foreground">{item.reason}</p>
                          <p className="text-xs text-muted-foreground">
                            Estado: {item.status} · {formatDate(item.createdAt)}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </article>

                <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-12">
                  <h2 className="mb-4 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                    <GraduationCap className="h-5 w-5 text-primary" /> Proponer cambio LMS
                  </h2>
                  <p className="mb-5 text-sm text-muted-foreground">
                    Como monitor puedes proponer la creacion o edicion de contenido. Tu solicitud sera revisada por un administrador antes de ser integrada al catalogo.
                  </p>

                  <form className="space-y-4" onSubmit={onSubmitProposal}>
                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Accion</label>
                        <StyledSelect
                          value={proposalForm.operation}
                          onChange={(e) => setProposalForm({ ...proposalForm, operation: e.target.value as ProposalOperation })}
                        >
                          <option value="create">Crear nuevo</option>
                          <option value="update">Editar existente</option>
                          <option value="delete">Eliminar</option>
                        </StyledSelect>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Tipo de entidad</label>
                        <StyledSelect
                          value={proposalForm.target}
                          onChange={(e) => setProposalForm({ ...proposalForm, target: e.target.value as ProposalTarget })}
                        >
                          <option value="guided_course">Curso guiado</option>
                          <option value="module">Modulo</option>
                          <option value="lesson">Leccion</option>
                          <option value="content">Laboratorio/Ejercicio</option>
                        </StyledSelect>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">ID Entidad (Slug)</label>
                        <input
                          className="w-full rounded-xl border border-border/35 bg-background/60 px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-primary/20"
                          placeholder="ej: compilers-intro"
                          value={proposalForm.entityId}
                          onChange={(e) => setProposalForm({ ...proposalForm, entityId: e.target.value })}
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Titulo publico</label>
                        <input
                          className="w-full rounded-xl border border-border/35 bg-background/60 px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-primary/20"
                          placeholder="ej: Introduccion a Compiladores"
                          value={proposalForm.entityTitle}
                          onChange={(e) => setProposalForm({ ...proposalForm, entityTitle: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Resumen / Teoria (Markdown)</label>
                        <textarea
                          className="min-h-[120px] w-full rounded-xl border border-border/35 bg-background/60 px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-primary/20"
                          placeholder="Describe el cambio o contenido..."
                          value={proposalForm.summary}
                          onChange={(e) => setProposalForm({ ...proposalForm, summary: e.target.value })}
                        />
                      </div>

                      <div className="space-y-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">URL Video (Opcional)</label>
                          <input
                            className="w-full rounded-xl border border-border/35 bg-background/60 px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-primary/20"
                            placeholder="https://youtube.com/..."
                            value={proposalForm.videoUrl}
                            onChange={(e) => setProposalForm({ ...proposalForm, videoUrl: e.target.value })}
                          />
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Monitores IDs (Comas)</label>
                          <input
                            className="w-full rounded-xl border border-border/35 bg-background/60 px-3 py-2 text-sm text-foreground focus:ring-2 focus:ring-primary/20"
                            placeholder="mon-juan, mon-ana"
                            value={proposalForm.monitorIds}
                            onChange={(e) => setProposalForm({ ...proposalForm, monitorIds: e.target.value })}
                          />
                        </div>
                      </div>
                    </div>

                    {proposalError && (
                      <p className="rounded-lg bg-destructive/10 p-3 text-xs font-medium text-destructive">{proposalError}</p>
                    )}
                    {proposalSuccess && (
                      <p className="rounded-lg bg-emerald-500/10 p-3 text-xs font-medium text-emerald-300">{proposalSuccess}</p>
                    )}

                    <Button type="submit" disabled={proposalBusy} className="gap-2">
                      {proposalBusy ? "Enviando..." : "Enviar propuesta de cambio"}
                    </Button>
                  </form>
                </article>

              </>
            ) : (
              <>
                <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-8">
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h2 className="text-xl font-bold text-foreground">Rutas activas</h2>
                    <span className="text-xs text-muted-foreground">{activeCourses} activas · {completedCourses} completadas</span>
                  </div>

                  <div className="mb-4 h-2 overflow-hidden rounded-full bg-muted/80">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary via-secondary to-primary"
                      style={{ width: `${courseCompletionRate}%` }}
                    />
                  </div>
                  <p className="mb-4 text-xs text-muted-foreground">Progreso total de rutas: {courseCompletionRate}%</p>

                  {courseProgress.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Aun no hay avance guardado en cursos.</p>
                  ) : (
                    <div className="space-y-2">
                      {courseProgress.slice(0, 5).map((item) => {
                        const courseTitle = courseTitleByID.get(item.courseId) || item.courseId;
                        return (
                          <Link
                            key={item.courseId}
                            to={item.completed ? `/courses/${item.courseId}/info` : `/courses/${item.courseId}`}
                            className="flex items-center justify-between rounded-xl bg-background/50 px-3 py-2 text-sm hover:bg-background/70 transition-colors"
                          >
                            <span className="font-medium text-foreground">{courseTitle}</span>
                            <span className="text-xs text-muted-foreground">
                              {item.completed ? "Completado" : "Activo"} · {formatDate(item.updatedAt)}
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </article>

                <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-4">
                  <h2 className="mb-4 text-xl font-bold text-foreground">Top rankings</h2>
                  {rankingPreview.length === 0 ? (
                    <EmptyState message="Aun no hay datos de ranking disponibles." className="mb-4" />
                  ) : (
                    <div className="space-y-3">
                      {rankingPreview.slice(0, 5).map((entry) => (
                        <div key={entry.userId} className="flex items-center gap-3 rounded-xl bg-background/50 p-2.5">
                          <p className="w-8 text-center text-sm font-bold text-primary">#{entry.rank}</p>
                          <RetroAvatar avatarPreset={entry.avatarPreset} className="h-8 w-8" />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">{entry.name}</p>
                            <p className="truncate text-xs text-muted-foreground">@{entry.username}</p>
                          </div>
                          <p className="ml-auto text-xs font-semibold text-primary">{entry.globalXp} XP</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <Button asChild variant="secondary" className="mt-4 w-full">
                    <Link to="/rankings">Ver ranking completo</Link>
                  </Button>
                </article>

                <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-7">
                  <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                    <Activity className="h-5 w-5 text-primary" /> Actividad reciente
                  </h2>
                  {activityFeed.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Sin eventos recientes todavia.</p>
                  ) : (
                    <div className="space-y-2">
                      {activityFeed.map((item) => (
                        <div key={item.id} className="rounded-xl bg-background/50 px-3 py-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm text-foreground">{describeAction(item, courseTitleByID, contentTitleByID)}</p>
                            {getAwardedXP(item) > 0 ? (
                              <span className="rounded-full border border-emerald-500/50 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                                +{getAwardedXP(item)} XP
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs text-muted-foreground">{formatDate(item.createdAt)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </article>

              </>
            )}
          </section>
        )}
      </main>
    </div>
  );
};

export default Dashboard;
