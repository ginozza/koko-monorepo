import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { csrfHeaders } from "@/lib/csrf";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowUpRight, MessageSquareText, Plus, Search, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const API_URL = "/api";

type SessionUser = {
  id: string;
  username: string;
  role: string;
  avatarPreset?: number;
};

type CommunityPost = {
  id: string;
  authorId: string;
  author: string;
  category: string;
  title: string;
  body: string;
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

const categoryOptions = [
  { value: "general", label: "General" },
  { value: "compilers", label: "Compiladores" },
  { value: "operating-systems", label: "Sistemas Operativos" },
  { value: "ai", label: "IA" },
  { value: "data-structures", label: "Estructuras de Datos" },
  { value: "networks", label: "Redes" },
  { value: "databases", label: "Bases de Datos" },
  { value: "cybersecurity", label: "Ciberseguridad" },
] as const;

const reportReasonOptions = [
  "Contenido ofensivo o fuera de lineamientos",
  "Posible plagio o copia",
  "Información técnica incorrecta",
  "Spam o autopromoción",
  "Requiere revisión académica",
  "Otro...",
] as const;

const otherReportReasonOption = "Otro...";

const getCategoryLabel = (value: string) => {
  const found = categoryOptions.find((item) => item.value === value);
  return found?.label || "General";
};

const Community = () => {
  const navigate = useNavigate();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loadingSession, setLoadingSession] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(true);

  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [createCategory, setCreateCategory] = useState<string>("general");
  const [createTitle, setCreateTitle] = useState("");
  const [createBody, setCreateBody] = useState("");
  const [createError, setCreateError] = useState("");
  const [creatingPost, setCreatingPost] = useState(false);

  const [reportDialogPostID, setReportDialogPostID] = useState("");
  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(reportReasonOptions[4]);
  const [reportCustomReason, setReportCustomReason] = useState("");
  const [reportError, setReportError] = useState("");
  const [reportingPost, setReportingPost] = useState(false);
  const [reportedByPost, setReportedByPost] = useState<Record<string, boolean>>({});

  const [hidingByPost, setHidingByPost] = useState<Record<string, boolean>>({});
  const [moderationError, setModerationError] = useState("");

  const [reviewQueue, setReviewQueue] = useState<ReviewTicket[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [reviewActionByTicket, setReviewActionByTicket] = useState<Record<string, boolean>>({});
  const [reviewActionError, setReviewActionError] = useState("");

  const [reportHistory, setReportHistory] = useState<ReportHistoryItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const canSeeReviewQueue = user?.role === "admin" || user?.role === "instructor";
  const canHidePosts = user?.role === "admin" || user?.role === "instructor";
  const canReportPosts = Boolean(user?.id);

  const filteredPosts = useMemo(() => {
    const lowerSearch = searchQuery.toLowerCase().trim();
    let result = posts;
    if (activeFilter !== "all") {
      result = result.filter((post) => post.category === activeFilter);
    }
    if (lowerSearch) {
      result = result.filter(
        (post) =>
          post.title.toLowerCase().includes(lowerSearch) ||
          post.body.toLowerCase().includes(lowerSearch),
      );
    }
    return result;
  }, [activeFilter, searchQuery, posts]);

  const canCreatePost = createTitle.trim().length >= 4 && createBody.trim().length >= 8;

  const loadPosts = useCallback(async () => {
    setLoadingPosts(true);
    try {
      const response = await fetch(`${API_URL}/community/posts`, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        setPosts([]);
        return;
      }

      const payload = (await response.json()) as CommunityPost[];
      setPosts(payload || []);
    } finally {
      setLoadingPosts(false);
    }
  }, []);

  const loadReviewQueue = useCallback(async () => {
    if (!canSeeReviewQueue) {
      setReviewQueue([]);
      return;
    }

    setLoadingQueue(true);
    try {
      const response = await fetch(`${API_URL}/instructor/reviews?page=1&pageSize=6`, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        setReviewQueue([]);
        return;
      }

      const payload = (await response.json()) as ReviewTicket[];
      setReviewQueue(payload || []);
    } finally {
      setLoadingQueue(false);
    }
  }, [canSeeReviewQueue]);

  const loadReportHistory = useCallback(async () => {
    if (!canSeeReviewQueue) {
      setReportHistory([]);
      return;
    }

    setLoadingHistory(true);
    try {
      const response = await fetch(`${API_URL}/instructor/reports/history?status=all&days=30&page=1&pageSize=6`, {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        setReportHistory([]);
        return;
      }

      const payload = (await response.json()) as ReportHistoryItem[];
      setReportHistory(payload || []);
    } finally {
      setLoadingHistory(false);
    }
  }, [canSeeReviewQueue]);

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
        setLoadingSession(false);
      }
    };

    void loadSession();
    void loadPosts();
  }, [loadPosts, navigate]);

  useEffect(() => {
    void loadReviewQueue();
    void loadReportHistory();
  }, [loadReportHistory, loadReviewQueue]);

  const onCreatePost = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canCreatePost) {
      setCreateError("Escribe un título y un mensaje más descriptivo.");
      return;
    }

    setCreateError("");
    setCreatingPost(true);

    try {
      const response = await fetch(`${API_URL}/community/posts`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        credentials: "include",
        body: JSON.stringify({
          title: createTitle.trim(),
          body: createBody.trim(),
          category: createCategory,
        }),
      });

      if (!response.ok) {
        setCreateError("No fue posible crear la publicación.");
        return;
      }

      const created = (await response.json()) as CommunityPost;
      setPosts((current) => [created, ...current]);
      setCreateTitle("");
      setCreateBody("");
      setCreateCategory("general");
      setIsCreateDialogOpen(false);
    } finally {
      setCreatingPost(false);
    }
  };

  const openReportDialog = (postID: string) => {
    setReportDialogPostID(postID);
    setReportReason(reportReasonOptions[4]);
    setReportCustomReason("");
    setReportError("");
    setIsReportDialogOpen(true);
  };

  const onSubmitReport = async () => {
    if (!reportDialogPostID) {
      return;
    }

    const resolvedReason = reportReason === otherReportReasonOption
      ? reportCustomReason.trim()
      : reportReason;
    if (resolvedReason.length < 6) {
      setReportError("Escribe un motivo con al menos 6 caracteres.");
      return;
    }

    setReportError("");
    setReportingPost(true);

    try {
      const response = await fetch(`${API_URL}/community/posts/${reportDialogPostID}/report`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        credentials: "include",
        body: JSON.stringify({ reason: resolvedReason }),
      });

      if (!response.ok) {
        setReportError("No fue posible reportar esta publicación.");
        return;
      }

      setReportedByPost((current) => ({
        ...current,
        [reportDialogPostID]: true,
      }));
      setIsReportDialogOpen(false);
      if (canSeeReviewQueue) {
        await loadReviewQueue();
      }
    } finally {
      setReportingPost(false);
    }
  };

  const onHidePost = async (postID: string) => {
    if (!canHidePosts) {
      return;
    }

    setModerationError("");
    setHidingByPost((current) => ({ ...current, [postID]: true }));

    try {
      const response = await fetch(`${API_URL}/instructor/moderation/posts/${postID}/hide`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        setModerationError("No fue posible ocultar la publicación.");
        return;
      }

      setPosts((current) => current.filter((post) => post.id !== postID));
    } finally {
      setHidingByPost((current) => ({ ...current, [postID]: false }));
    }
  };

  const onReviewTicket = async (ticketID: string, decision: "resolve" | "dismiss") => {
    if (!canSeeReviewQueue) {
      return;
    }

    setReviewActionError("");
    setReviewActionByTicket((current) => ({ ...current, [ticketID]: true }));

    try {
      const endpoint = decision === "resolve" ? "resolve" : "dismiss";
      const response = await fetch(`${API_URL}/instructor/reports/${ticketID}/${endpoint}`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        setReviewActionError("No fue posible actualizar el reporte.");
        return;
      }

      await loadReviewQueue();
      await loadReportHistory();
    } finally {
      setReviewActionByTicket((current) => ({ ...current, [ticketID]: false }));
    }
  };

  return (
    <div className="bn-page">
      <main className="bn-container py-8 md:py-10">
        <section className="bn-hero-block mb-7 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              <MessageSquareText className="h-3.5 w-3.5" /> Foro
            </p>
            <h1 className="text-3xl font-bold md:text-5xl">Comunidad</h1>
            <p className="mt-2 text-sm text-muted-foreground md:text-base">
              Publica dudas y avances para abrir hilos por tema.
            </p>
          </div>

          <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-border/35 bg-background/35 p-5">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Actividad visible</p>
              <p className="mt-1 text-3xl font-bold text-primary">{posts.length}</p>
              <p className="text-xs text-muted-foreground">hilos activos</p>
            </div>
            <Button onClick={() => setIsCreateDialogOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" /> Nueva publicación
            </Button>
          </div>
        </section>

        {canSeeReviewQueue ? (
          <section className="mb-6 rounded-2xl border border-border/35 bg-background/35 p-5">
            <h2 className="mb-3 inline-flex items-center gap-2 text-lg font-bold text-foreground">
              <ShieldAlert className="h-4 w-4 text-primary" /> Panel académico
            </h2>
            {reviewActionError ? <p className="mb-2 text-xs text-destructive">{reviewActionError}</p> : null}

            <div className="grid gap-4 lg:grid-cols-2">
              <div>
                <div className="mb-2 text-xs uppercase tracking-[0.14em] text-muted-foreground">
                  {loadingQueue ? <Skeleton className="h-3 w-28 rounded-full" /> : `${reviewQueue.length} tickets`}
                </div>
                <div className="space-y-2">
                  {loadingQueue ? (
                    Array.from({ length: 3 }).map((_, index) => (
                      <article key={`queue-skeleton-${index}`} className="rounded-xl bg-background/50 p-3">
                        <Skeleton className="mb-2 h-4 w-5/6 rounded-md" />
                        <Skeleton className="h-3 w-1/2 rounded-md" />
                        <div className="mt-2 flex gap-2">
                          <Skeleton className="h-8 w-20 rounded-md" />
                          <Skeleton className="h-8 w-20 rounded-md" />
                        </div>
                      </article>
                    ))
                  ) : (
                    reviewQueue.map((ticket) => (
                      <article key={ticket.ticketId} className="rounded-xl bg-background/50 p-3">
                        <p className="truncate text-sm font-semibold text-foreground">{ticket.topic}</p>
                        <p className="text-[11px] text-muted-foreground">{new Date(ticket.createdAt).toLocaleString("es-CO")}</p>
                        {ticket.source === "community-report" ? (
                          <div className="mt-2 flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              onClick={() => void onReviewTicket(ticket.ticketId, "resolve")}
                              disabled={reviewActionByTicket[ticket.ticketId]}
                            >
                              {reviewActionByTicket[ticket.ticketId] ? "Procesando..." : "Resolver"}
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => void onReviewTicket(ticket.ticketId, "dismiss")}
                              disabled={reviewActionByTicket[ticket.ticketId]}
                            >
                              Descartar
                            </Button>
                          </div>
                        ) : null}
                      </article>
                    ))
                  )}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs uppercase tracking-[0.14em] text-muted-foreground">
                  {loadingHistory ? <Skeleton className="h-3 w-36 rounded-full" /> : `${reportHistory.length} reportes recientes`}
                </div>
                <div className="space-y-2">
                  {loadingHistory ? (
                    Array.from({ length: 3 }).map((_, index) => (
                      <article key={`history-skeleton-${index}`} className="rounded-xl bg-background/50 p-3">
                        <Skeleton className="mb-2 h-4 w-5/6 rounded-md" />
                        <Skeleton className="h-3 w-20 rounded-md" />
                      </article>
                    ))
                  ) : (
                    reportHistory.map((item) => (
                      <article key={item.id} className="rounded-xl bg-background/50 p-3">
                        <p className="truncate text-sm font-semibold text-foreground">{item.reason}</p>
                        <p className="text-xs uppercase tracking-wide text-primary">{item.status}</p>
                      </article>
                    ))
                  )}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <div className="relative mb-4">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por título o contenido..."
            className="pl-9"
          />
        </div>

        <section className="mb-4 flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant={activeFilter === "all" ? "default" : "outline"}
            onClick={() => setActiveFilter("all")}
          >
            Todas
          </Button>
          {categoryOptions.map((option) => (
            <Button
              key={option.value}
              type="button"
              size="sm"
              variant={activeFilter === option.value ? "default" : "outline"}
              onClick={() => setActiveFilter(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </section>

        {moderationError ? <p className="mb-3 text-xs text-destructive">{moderationError}</p> : null}

        {loadingSession || loadingPosts ? (
          <CommunitySkeleton />
        ) : filteredPosts.length === 0 ? (
          <p className="text-sm text-muted-foreground">No hay publicaciones para este dominio.</p>
        ) : (
          <section className="grid gap-4 xl:grid-cols-2">
            {filteredPosts.map((post) => (
              <article key={post.id} className="rounded-2xl border border-border/25 bg-background/35 p-5">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <p className="mb-1 text-xs uppercase tracking-[0.14em] text-primary">{getCategoryLabel(post.category)}</p>
                    <h2 className="text-xl font-semibold text-foreground">{post.title}</h2>
                    <p className="text-xs text-muted-foreground">
                      <Link to={`/profiles/id/${post.authorId}`} className="transition hover:text-primary">{post.author}</Link>
                      {" · "}
                      {new Date(post.createdAt).toLocaleString("es-CO")}
                    </p>
                  </div>

                  {canReportPosts && user?.id !== post.authorId ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="text-red-500 hover:bg-red-500/15 hover:text-red-400"
                      onClick={() => openReportDialog(post.id)}
                      disabled={reportingPost || reportedByPost[post.id]}
                    >
                      <AlertTriangle className="h-4 w-4" />
                      <span className="sr-only">Reportar publicación</span>
                    </Button>
                  ) : null}
                </div>

                <p className="line-clamp-4 text-sm text-muted-foreground">{post.body}</p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button asChild>
                    <Link to={`/community/posts/${post.id}`} className="gap-2">
                      Abrir hilo <ArrowUpRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  {canHidePosts ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void onHidePost(post.id)}
                      disabled={hidingByPost[post.id]}
                    >
                      {hidingByPost[post.id] ? "Ocultando..." : "Ocultar"}
                    </Button>
                  ) : null}
                </div>
              </article>
            ))}
          </section>
        )}
      </main>

      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Nueva publicación</DialogTitle>
            <DialogDescription>Publica una duda o avance para abrir un hilo de discusión.</DialogDescription>
          </DialogHeader>

          <form className="space-y-3" onSubmit={onCreatePost}>
            <div className="flex flex-wrap gap-2">
              {categoryOptions.map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={createCategory === option.value ? "default" : "outline"}
                  onClick={() => setCreateCategory(option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>

            <Input
              value={createTitle}
              onChange={(event) => setCreateTitle(event.target.value)}
              placeholder="Título"
              maxLength={120}
            />
            <Textarea
              value={createBody}
              onChange={(event) => setCreateBody(event.target.value)}
              placeholder="Describe tu caso técnico..."
              maxLength={1200}
              className="min-h-[140px]"
            />

            {createError ? <p className="text-sm text-destructive">{createError}</p> : null}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={creatingPost || !canCreatePost}>
                {creatingPost ? "Publicando..." : "Publicar"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={isReportDialogOpen} onOpenChange={setIsReportDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reportar publicación</DialogTitle>
            <DialogDescription>
              Selecciona el motivo del reporte para enviarlo a revisión académica.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            {reportReasonOptions.map((reason) => (
              <Button
                key={reason}
                type="button"
                variant={reportReason === reason ? "default" : "outline"}
                className="w-full justify-start"
                onClick={() => setReportReason(reason)}
              >
                {reason}
              </Button>
            ))}
          </div>

          {reportReason === otherReportReasonOption ? (
            <Textarea
              value={reportCustomReason}
              onChange={(event) => setReportCustomReason(event.target.value)}
              placeholder="Escribe el motivo del reporte..."
              maxLength={240}
              className="min-h-[100px]"
            />
          ) : null}

          {reportError ? <p className="text-sm text-destructive">{reportError}</p> : null}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setIsReportDialogOpen(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={() => void onSubmitReport()} disabled={reportingPost}>
              {reportingPost ? "Enviando..." : "Enviar reporte"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const CommunitySkeleton = () => {
  return (
    <div className="space-y-6">
      <section className="bn-hero-block grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div>
          <Skeleton className="mb-3 h-6 w-24 rounded-full" />
          <Skeleton className="h-10 w-56 max-w-full rounded-md md:h-12" />
          <Skeleton className="mt-3 h-4 w-80 max-w-full rounded-md" />
        </div>
        <div className="rounded-2xl border border-border/35 bg-background/35 p-5">
          <Skeleton className="h-4 w-36 rounded-md" />
          <Skeleton className="mt-3 h-8 w-16 rounded-md" />
          <Skeleton className="mt-2 h-4 w-20 rounded-md" />
          <Skeleton className="mt-5 h-10 w-44 rounded-md" />
        </div>
      </section>

      <section className="rounded-2xl border border-border/35 bg-background/35 p-5">
        <Skeleton className="mb-4 h-6 w-44 rounded-md" />
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="rounded-xl bg-background/50 p-3">
                <Skeleton className="mb-2 h-4 w-24 rounded-md" />
                <Skeleton className="h-4 w-5/6 rounded-md" />
              </div>
            ))}
          </div>
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="rounded-xl bg-background/50 p-3">
                <Skeleton className="mb-2 h-4 w-24 rounded-md" />
                <Skeleton className="h-4 w-5/6 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        {Array.from({ length: 4 }).map((_, index) => (
          <article key={index} className="rounded-2xl border border-border/25 bg-background/35 p-5">
            <Skeleton className="mb-2 h-4 w-28 rounded-md" />
            <Skeleton className="mb-3 h-7 w-5/6 rounded-md" />
            <Skeleton className="mb-4 h-4 w-full rounded-md" />
            <Skeleton className="h-4 w-2/3 rounded-md" />
          </article>
        ))}
      </section>
    </div>
  );
};

export default Community;
