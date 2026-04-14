import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  Flame,
  GitPullRequest,
  GraduationCap,
  Send,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Trophy,
  Users,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import PlatformHeader from "@/components/layout/PlatformHeader";
import RetroAvatar from "@/components/profile/RetroAvatar";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";

type SessionUser = {
  id: string;
  name: string;
  username: string;
  role: string;
  plan: string;
  avatarPreset?: number;
  equippedIcon?: string;
  equippedFrame?: string;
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

type ContentProposal = {
  id: string;
  target: ProposalTarget;
  title: string;
  summary: string;
  status: "pending" | "approved" | "rejected";
  reviewNote?: string;
  createdAt: string;
  updatedAt: string;
};

const describeAction = (item: ActivityEvent) => {
  if (item.action === "save_course_progress") {
    return `Actualizaste avance en ${item.entityId}`;
  }
  if (item.action === "submit_content") {
    return `Completaste laboratorio ${item.entityId}`;
  }
  if (item.action === "create_post") {
    return "Publicaste un hilo en comunidad";
  }
  if (item.action === "create_reply") {
    return "Participaste en un hilo de comunidad";
  }
  if (item.action === "verify_reply") {
    return "Verificaste un mensaje como monitoría";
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
    return "Ganaste XP por mensaje verificado por monitoría";
  }
  if (item.action === "live_attendance_25m_xp") {
    return "Ganaste XP por asistir más de 25 min a monitoría";
  }
  if (item.action === "unlock_shop_item") {
    return "Desbloqueaste un cosmético en la tienda";
  }
  return item.action.replaceAll("_", " ");
};

const getAwardedXP = (item: ActivityEvent) => {
  const value = Number(item.meta?.xpAwarded || "0");
  if (!Number.isFinite(value) || value <= 0) {
    return 0;
  }
  return Math.floor(value);
};

const formatDate = (value: string) => new Date(value).toLocaleString("es-CO");

const proposalTargetLabel: Record<ProposalTarget, string> = {
  learning_path: "Ruta",
  guided_course: "Curso guiado",
  module: "Modulo",
  lesson: "Leccion",
  content: "Contenido",
};

const proposalStatusLabel: Record<ContentProposal["status"], string> = {
  pending: "Pendiente",
  approved: "Aprobada",
  rejected: "Rechazada",
};

const Dashboard = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<SessionUser | null>(null);

  const [progressMe, setProgressMe] = useState<ProgressMe | null>(null);
  const [courseProgress, setCourseProgress] = useState<CourseProgress[]>([]);
  const [communityPostCount, setCommunityPostCount] = useState(0);
  const [rankingPreview, setRankingPreview] = useState<RankingEntry[]>([]);
  const [shopState, setShopState] = useState<ShopState | null>(null);
  const [activityFeed, setActivityFeed] = useState<ActivityEvent[]>([]);

  const [reviewQueue, setReviewQueue] = useState<ReviewTicket[]>([]);
  const [reportHistory, setReportHistory] = useState<ReportHistoryItem[]>([]);
  const [liveRooms, setLiveRooms] = useState<LiveRoom[]>([]);
  const [proposalHistory, setProposalHistory] = useState<ContentProposal[]>([]);
  const [proposalBusy, setProposalBusy] = useState(false);
  const [proposalError, setProposalError] = useState("");
  const [proposalSuccess, setProposalSuccess] = useState("");
  const [proposalForm, setProposalForm] = useState({
    target: "content" as ProposalTarget,
    entityId: "",
    entityTitle: "",
    summary: "",
  });

  useEffect(() => {
    const loadSession = async () => {
      try {
        const meResponse = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (!meResponse.ok) {
          navigate("/login", { replace: true });
          return;
        }

        const mePayload = (await meResponse.json()) as SessionUser;
        setUser(mePayload);

        const isMonitor = mePayload.role === "instructor" || mePayload.role === "admin";

        if (isMonitor) {
          const [queueResponse, historyResponse, liveRoomsResponse, proposalsResponse] = await Promise.all([
            fetch(`${API_URL}/instructor/reviews?page=1&pageSize=6`, {
              method: "GET",
              credentials: "include",
            }),
            fetch(`${API_URL}/instructor/reports/history?status=all&days=30&page=1&pageSize=6`, {
              method: "GET",
              credentials: "include",
            }),
            fetch(`${API_URL}/live/rooms`, { method: "GET", credentials: "include" }),
            fetch(`${API_URL}/instructor/proposals/mine?status=all`, {
              method: "GET",
              credentials: "include",
            }),
          ]);

          if (queueResponse.ok) {
            const payload = (await queueResponse.json()) as ReviewTicket[];
            setReviewQueue(payload || []);
          }

          if (historyResponse.ok) {
            const payload = (await historyResponse.json()) as ReportHistoryItem[];
            setReportHistory(payload || []);
          }

          if (liveRoomsResponse.ok) {
            const payload = (await liveRoomsResponse.json()) as LiveRoom[];
            setLiveRooms(payload || []);
          }

          if (proposalsResponse.ok) {
            const payload = (await proposalsResponse.json()) as ContentProposal[];
            setProposalHistory(payload || []);
          }
        } else {
          const [
            progressResponse,
            courseProgressResponse,
            postsResponse,
            rankingResponse,
            shopResponse,
            activityResponse,
          ] = await Promise.all([
            fetch(`${API_URL}/progress/me`, { method: "GET", credentials: "include" }),
            fetch(`${API_URL}/progress/courses`, { method: "GET", credentials: "include" }),
            fetch(`${API_URL}/community/posts`, { method: "GET", credentials: "include" }),
            fetch(`${API_URL}/progress/rankings?limit=6`, { method: "GET", credentials: "include" }),
            fetch(`${API_URL}/shop/me`, { method: "GET", credentials: "include" }),
            fetch(`${API_URL}/progress/activity/me?limit=8`, { method: "GET", credentials: "include" }),
          ]);

          if (progressResponse.ok) {
            const payload = (await progressResponse.json()) as ProgressMe;
            setProgressMe(payload);
          }

          if (courseProgressResponse.ok) {
            const payload = (await courseProgressResponse.json()) as CourseProgress[];
            setCourseProgress(payload || []);
          }

          if (postsResponse.ok) {
            const payload = (await postsResponse.json()) as Array<{ id: string }>;
            setCommunityPostCount(payload.length);
          }

          if (rankingResponse.ok) {
            const payload = (await rankingResponse.json()) as RankingEntry[];
            setRankingPreview(payload || []);
          }

          if (shopResponse.ok) {
            const payload = (await shopResponse.json()) as ShopState;
            setShopState(payload);
          }

          if (activityResponse.ok) {
            const payload = (await activityResponse.json()) as ActivityEvent[];
            setActivityFeed(payload || []);
          }
        }
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setLoading(false);
      }
    };

    void loadSession();
  }, [navigate]);

  const buildProposalPayload = () => {
    const entityID = proposalForm.entityId.trim();
    const entityTitle = proposalForm.entityTitle.trim();
    const summary = proposalForm.summary.trim();

    if (!entityID || !entityTitle || summary.length < 12) {
      return null;
    }

    const base = {
      target: proposalForm.target,
      title: `Propuesta ${proposalTargetLabel[proposalForm.target]}: ${entityTitle}`,
      summary,
    };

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
          requiresPlan: "guided",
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
          contentIds: [],
        },
      };
    }

    return {
      ...base,
      content: {
        id: entityID,
        lessonId: "lesson-comp-lex-1",
        type: "exercise",
        title: entityTitle,
        statement: summary,
        language: "python",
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
      setProposalError("Completa ID, titulo y resumen (minimo 12 caracteres).");
      return;
    }

    setProposalBusy(true);
    try {
      const response = await fetch(`${API_URL}/instructor/proposals`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        setProposalError("No fue posible enviar la propuesta.");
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

      setProposalSuccess("Propuesta enviada para revision admin.");
      setProposalForm((current) => ({ ...current, entityId: "", entityTitle: "", summary: "" }));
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
    if (!shopState) {
      return null;
    }

    return [...shopState.items]
      .filter((item) => !shopState.unlockedItems.includes(item.id))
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
  const pendingProposals = useMemo(
    () => proposalHistory.filter((item) => item.status === "pending").length,
    [proposalHistory],
  );

  return (
    <div className="bn-page">
      <PlatformHeader user={user} />

      <main className="bn-container py-8 md:py-10">
        {isMonitor ? (
          <section className="bn-hero-block mb-8 grid gap-8 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                <GraduationCap className="h-3.5 w-3.5" /> Panel monitorias y revision
              </p>
              <h1 className="text-3xl font-bold leading-tight md:text-5xl">
                Hola @{user?.username || "monitor"}, enfoca tus sesiones y revisiones academicas.
              </h1>

              <div className="mt-6 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-background/45 p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Tickets abiertos</p>
                  <p className="mt-1 text-2xl font-bold text-foreground">{reviewQueue.length}</p>
                </div>
                <div className="rounded-2xl bg-background/45 p-4">
                  <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Propuestas pendientes</p>
                  <p className="mt-1 text-2xl font-bold text-foreground">{pendingProposals}</p>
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
                  <Link to="/community">Gestionar reportes y comunidad</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/courses">Ver rutas y cursos</Link>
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
                Hola @user, tu avance va en serio.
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
                  <p className="mt-1 text-2xl font-bold text-foreground">{progressMe?.streak || 0}d</p>
                </div>
              </div>
            </div>

            <aside className="rounded-2xl border border-border/35 bg-background/40 p-5">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Momentum</p>
              <div className="mt-4 space-y-3">
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                  <Trophy className="h-4 w-4" /> Ranking actual: {myRank ? `#${myRank}` : "Sin posicion"}
                </p>
                <p className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Users className="h-4 w-4 text-primary" /> {communityPostCount} publicaciones visibles
                </p>
                <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                  <ShoppingBag className="h-4 w-4 text-primary" /> XP en tienda: {shopState?.xp || 0}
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
                  <Link to="/shop">Abrir tienda XP</Link>
                </Button>
              </div>
            </aside>
          </section>
        )}

        {loading ? (
          <p className="text-sm text-muted-foreground">Cargando panel...</p>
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
                    <Link to="/community">Abrir flujo de revision</Link>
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

                <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-7">
                  <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                    <GitPullRequest className="h-5 w-5 text-primary" /> Flujo de propuestas academicas
                  </h2>

                  <form className="grid gap-2 md:grid-cols-2" onSubmit={(event) => void onSubmitProposal(event)}>
                    <label className="text-xs text-muted-foreground md:col-span-2" htmlFor="proposal-target">Tipo de propuesta</label>
                    <select
                      id="proposal-target"
                      className="rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm text-foreground"
                      value={proposalForm.target}
                      onChange={(event) => setProposalForm((current) => ({
                        ...current,
                        target: event.target.value as ProposalTarget,
                      }))}
                    >
                      <option value="content">Contenido</option>
                      <option value="lesson">Leccion</option>
                      <option value="module">Modulo</option>
                      <option value="guided_course">Curso guiado</option>
                      <option value="learning_path">Ruta</option>
                    </select>

                    <input
                      className="rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm text-foreground"
                      placeholder="ID tecnico (ej: content-so-scheduler-2)"
                      value={proposalForm.entityId}
                      onChange={(event) => setProposalForm((current) => ({ ...current, entityId: event.target.value }))}
                    />
                    <input
                      className="rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm text-foreground md:col-span-2"
                      placeholder="Titulo de la propuesta"
                      value={proposalForm.entityTitle}
                      onChange={(event) => setProposalForm((current) => ({ ...current, entityTitle: event.target.value }))}
                    />
                    <textarea
                      className="min-h-20 rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm text-foreground md:col-span-2"
                      placeholder="Resume objetivo, alcance y criterio de evaluacion."
                      value={proposalForm.summary}
                      onChange={(event) => setProposalForm((current) => ({ ...current, summary: event.target.value }))}
                    />

                    <div className="md:col-span-2 flex flex-wrap items-center gap-2">
                      <Button type="submit" disabled={proposalBusy} className="gap-1.5">
                        <Send className="h-4 w-4" /> {proposalBusy ? "Enviando..." : "Enviar propuesta"}
                      </Button>
                      {proposalError ? <p className="text-xs text-destructive">{proposalError}</p> : null}
                      {proposalSuccess ? <p className="text-xs text-emerald-300">{proposalSuccess}</p> : null}
                    </div>
                  </form>

                  <div className="mt-4 space-y-2">
                    {proposalHistory.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Aun no has enviado propuestas.</p>
                    ) : (
                      proposalHistory.slice(0, 5).map((item) => (
                        <div key={item.id} className="rounded-xl border border-border/20 bg-background/45 px-3 py-2">
                          <p className="text-sm font-semibold text-foreground">{item.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {proposalTargetLabel[item.target]} · {proposalStatusLabel[item.status]} · {formatDate(item.updatedAt)}
                          </p>
                          {item.reviewNote ? <p className="mt-1 text-xs text-primary">Nota admin: {item.reviewNote}</p> : null}
                        </div>
                      ))
                    )}
                  </div>
                </article>

                <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-5">
                  <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                    <Sparkles className="h-5 w-5 text-primary" /> Accesos del monitor
                  </h2>
                  <div className="grid gap-2">
                    <Button asChild>
                      <Link to="/live/monitorias">Entrar a monitorias</Link>
                    </Button>
                    <Button asChild variant="secondary">
                      <Link to="/community">Atender reportes en comunidad</Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link to="/courses">
                        <BookOpen className="mr-1.5 h-4 w-4" /> Revisar rutas y contenido
                      </Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link to="/profile">Editar perfil de monitor</Link>
                    </Button>
                  </div>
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
                      {courseProgress.slice(0, 5).map((item) => (
                        <div key={item.courseId} className="flex items-center justify-between rounded-xl bg-background/50 px-3 py-2 text-sm">
                          <span className="font-medium text-foreground">{item.courseId}</span>
                          <span className="text-xs text-muted-foreground">
                            {item.completed ? "Completado" : "Activo"} · {formatDate(item.updatedAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>

                <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-4">
                  <h2 className="mb-4 text-xl font-bold text-foreground">Top rankings</h2>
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
                            <p className="text-sm text-foreground">{describeAction(item)}</p>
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

                <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-5">
                  <h2 className="mb-3 inline-flex items-center gap-2 text-xl font-bold text-foreground">
                    <Sparkles className="h-5 w-5 text-primary" /> Accesos rapidos
                  </h2>
                  <div className="grid gap-2">
                    <Button asChild>
                      <Link to="/community">Entrar a comunidad</Link>
                    </Button>
                    <Button asChild variant="secondary">
                      <Link to="/live/monitorias">Ir a monitorias</Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link to="/profile">Editar perfil</Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link to="/billing">Gestionar membresia</Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link to="/courses">
                        <BookOpen className="mr-1.5 h-4 w-4" /> Explorar rutas
                      </Link>
                    </Button>
                    <Button asChild variant="outline">
                      <Link to="/shop">
                        <Flame className="mr-1.5 h-4 w-4" /> Gastar XP en tienda
                      </Link>
                    </Button>
                  </div>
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
