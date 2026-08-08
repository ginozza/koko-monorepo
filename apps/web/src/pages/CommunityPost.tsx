import { FormEvent, useEffect, useMemo, useState } from "react";
import { csrfHeaders } from "@/lib/csrf";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, CheckCircle2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
import RetroAvatar from "@/components/profile/RetroAvatar";

const API_URL = "/api";

type SessionUser = {
  id: string;
  name: string;
  username: string;
  role: string;
  plan: string;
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

type CommunityReply = {
  id: string;
  postId: string;
  authorId: string;
  author: string;
  authorAvatarPreset: number;
  body: string;
  verifiedByMonitor: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
};

const reportReasonOptions = [
  "Contenido ofensivo o fuera de lineamientos",
  "Posible plagio o copia",
  "Información técnica incorrecta",
  "Spam o autopromoción",
  "Requiere revisión académica",
  "Otro...",
] as const;

const otherReportReasonOption = "Otro...";

const categoryLabel = (value: string) => {
  switch (value) {
    case "compilers":
      return "Compiladores";
    case "operating-systems":
      return "Sistemas Operativos";
    case "ai":
      return "IA";
    default:
      return "General";
  }
};

const CommunityPostPage = () => {
  const navigate = useNavigate();
  const { postID = "" } = useParams();

  const [user, setUser] = useState<SessionUser | null>(null);
  const [post, setPost] = useState<CommunityPost | null>(null);
  const [replies, setReplies] = useState<CommunityReply[]>([]);

  const [loadingSession, setLoadingSession] = useState(true);
  const [loadingPost, setLoadingPost] = useState(true);
  const [postError, setPostError] = useState("");

  const [replyBody, setReplyBody] = useState("");
  const [submittingReply, setSubmittingReply] = useState(false);
  const [replyError, setReplyError] = useState("");

  const [isReportDialogOpen, setIsReportDialogOpen] = useState(false);
  const [reportReason, setReportReason] = useState<string>(reportReasonOptions[4]);
  const [reportCustomReason, setReportCustomReason] = useState("");
  const [reportError, setReportError] = useState("");
  const [reportTarget, setReportTarget] = useState<{ kind: "post" | "reply"; id: string }>({ kind: "post", id: "" });
  const [reportingTargetID, setReportingTargetID] = useState("");
  const [reportedPosts, setReportedPosts] = useState<Record<string, boolean>>({});
  const [reportedReplies, setReportedReplies] = useState<Record<string, boolean>>({});
  const [verifyingReplyID, setVerifyingReplyID] = useState("");
  const [verifyError, setVerifyError] = useState("");

  const [hidingPost, setHidingPost] = useState(false);

  const canHidePost = user?.role === "admin" || user?.role === "instructor";
  const canVerifyReplies = user?.role === "admin" || user?.role === "instructor";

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
  }, [navigate]);

  useEffect(() => {
    if (!postID) {
      setPostError("Publicación inválida.");
      setLoadingPost(false);
      return;
    }

    const loadPost = async () => {
      setLoadingPost(true);
      setPostError("");
      try {
        const [postResponse, repliesResponse] = await Promise.all([
          fetch(`${API_URL}/community/posts/${postID}`, {
            method: "GET",
            credentials: "include",
          }),
          fetch(`${API_URL}/community/posts/${postID}/replies`, {
            method: "GET",
            credentials: "include",
          }),
        ]);

        if (!postResponse.ok) {
          setPost(null);
          setPostError("No encontramos esta publicación.");
          return;
        }

        const postPayload = (await postResponse.json()) as CommunityPost;
        setPost(postPayload);

        if (repliesResponse.ok) {
          const repliesPayload = (await repliesResponse.json()) as CommunityReply[];
          setReplies(repliesPayload || []);
        } else {
          setReplies([]);
        }
      } finally {
        setLoadingPost(false);
      }
    };

    void loadPost();
  }, [postID]);

  const onReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = replyBody.trim();

    if (body.length < 2) {
      setReplyError("La respuesta debe tener al menos 2 caracteres.");
      return;
    }

    setReplyError("");
    setSubmittingReply(true);

    try {
      const response = await fetch(`${API_URL}/community/posts/${postID}/replies`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        credentials: "include",
        body: JSON.stringify({ body }),
      });

      if (!response.ok) {
        setReplyError("No fue posible publicar la respuesta.");
        return;
      }

      const created = (await response.json()) as CommunityReply;
      setReplies((current) => [...current, created]);
      setReplyBody("");
    } finally {
      setSubmittingReply(false);
    }
  };

  const openReportDialog = (kind: "post" | "reply", id: string) => {
    setReportTarget({ kind, id });
    setReportReason(reportReasonOptions[4]);
    setReportCustomReason("");
    setReportError("");
    setIsReportDialogOpen(true);
  };

  const onReport = async () => {
    if (!reportTarget.id) {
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
    setReportingTargetID(reportTarget.id);

    try {
      const endpoint =
        reportTarget.kind === "post"
          ? `${API_URL}/community/posts/${reportTarget.id}/report`
          : `${API_URL}/community/replies/${reportTarget.id}/report`;

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        credentials: "include",
        body: JSON.stringify({ reason: resolvedReason }),
      });

      if (!response.ok) {
        setReportError(reportTarget.kind === "post" ? "No fue posible reportar esta publicación." : "No fue posible reportar esta respuesta.");
        return;
      }

      if (reportTarget.kind === "post") {
        setReportedPosts((current) => ({
          ...current,
          [reportTarget.id]: true,
        }));
      } else {
        setReportedReplies((current) => ({
          ...current,
          [reportTarget.id]: true,
        }));
      }
      setIsReportDialogOpen(false);
    } finally {
      setReportingTargetID("");
    }
  };

  const onHidePost = async () => {
    if (!canHidePost || !postID) {
      return;
    }

    setHidingPost(true);
    try {
      const response = await fetch(`${API_URL}/instructor/moderation/posts/${postID}/hide`, {
        method: "POST",
        credentials: "include",
      });

      if (response.ok) {
        navigate("/community", { replace: true });
      }
    } finally {
      setHidingPost(false);
    }
  };

  const onVerifyReply = async (replyID: string) => {
    if (!canVerifyReplies) {
      return;
    }

    setVerifyError("");
    setVerifyingReplyID(replyID);
    try {
      const response = await fetch(`${API_URL}/community/replies/${replyID}/verify`, {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        setVerifyError("No fue posible verificar este mensaje.");
        return;
      }

      const updated = (await response.json()) as CommunityReply;
      setReplies((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    } finally {
      setVerifyingReplyID("");
    }
  };

  const canReport = useMemo(
    () => Boolean(user?.id && post && user.id !== post.authorId && !reportedPosts[post.id]),
    [post, reportedPosts, user?.id],
  );

  return (
    <div className="bn-page">
      <main className="bn-container py-8 md:py-10">
        <div className="mb-4">
          <Button asChild variant="outline" className="gap-2">
            <Link to="/community"><ArrowLeft className="h-4 w-4" />Volver a Comunidad</Link>
          </Button>
        </div>

        {loadingSession || loadingPost ? (
          <CommunityPostSkeleton />
        ) : postError ? (
          <p className="text-sm text-destructive">{postError}</p>
        ) : post ? (
          <div className="space-y-4">
            <Card className="border-border/60 bg-card/40">
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle>{post.title}</CardTitle>
                    <CardDescription>
                      <Link to={`/profiles/id/${post.authorId}`} className="transition hover:text-primary">{post.author}</Link>
                      {" · "}
                      {new Date(post.createdAt).toLocaleString("es-CO")}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{categoryLabel(post.category)}</Badge>
                    {canReport ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="text-red-500 hover:text-red-400"
                        onClick={() => openReportDialog("post", post.id)}
                      >
                        <AlertTriangle className="h-4 w-4" />
                        <span className="sr-only">Reportar publicación</span>
                      </Button>
                    ) : null}
                    {canHidePost ? (
                      <Button type="button" variant="outline" onClick={() => void onHidePost()} disabled={hidingPost}>
                        {hidingPost ? "Ocultando..." : "Ocultar"}
                      </Button>
                    ) : null}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{post.body}</p>
              </CardContent>
            </Card>

            <Card className="border-border/60 bg-card/40">
              <CardHeader>
                <CardTitle>Respuestas</CardTitle>
                <CardDescription>{replies.length} respuestas en este hilo.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {replies.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Aún no hay respuestas.</p>
                ) : (
                  replies.map((reply) => (
                    <div key={reply.id} className="rounded border border-border/60 bg-background/60 p-3">
                      <div className="mb-2 flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <RetroAvatar avatarPreset={reply.authorAvatarPreset} className="h-8 w-8" />
                          <div>
                            <Link to={`/profiles/id/${reply.authorId}`} className="text-sm font-medium text-foreground transition hover:text-primary">
                              {reply.author}
                            </Link>
                            <p className="text-[11px] text-muted-foreground">{new Date(reply.createdAt).toLocaleString("es-CO")}</p>
                            {reply.verifiedByMonitor ? (
                              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Mensaje verificado por monitor
                              </p>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          {canVerifyReplies && user?.id !== reply.authorId && !reply.verifiedByMonitor ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-8"
                              onClick={() => void onVerifyReply(reply.id)}
                              disabled={verifyingReplyID === reply.id}
                            >
                              {verifyingReplyID === reply.id ? "Verificando..." : "Verificar"}
                            </Button>
                          ) : null}

                          {user?.id && user.id !== reply.authorId && !reportedReplies[reply.id] ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-red-500 hover:text-red-400"
                              onClick={() => openReportDialog("reply", reply.id)}
                            >
                              <AlertTriangle className="h-4 w-4" />
                              <span className="sr-only">Reportar respuesta</span>
                            </Button>
                          ) : null}
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground">{reply.body}</p>
                    </div>
                  ))
                )}

                {verifyError ? <p className="text-xs text-destructive">{verifyError}</p> : null}

                <form className="space-y-2" onSubmit={onReply}>
                  <Input
                    value={replyBody}
                    onChange={(event) => setReplyBody(event.target.value)}
                    maxLength={600}
                    placeholder="Escribe tu respuesta..."
                  />
                  {replyError ? <p className="text-xs text-destructive">{replyError}</p> : null}
                  <Button type="submit" disabled={submittingReply}>
                    {submittingReply ? "Enviando..." : "Responder"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>
        ) : null}
      </main>

      <Dialog open={isReportDialogOpen} onOpenChange={setIsReportDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{reportTarget.kind === "reply" ? "Reportar respuesta" : "Reportar publicación"}</DialogTitle>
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
            <Button type="button" onClick={() => void onReport()} disabled={Boolean(reportingTargetID)}>
              {reportingTargetID ? "Enviando..." : "Enviar reporte"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const CommunityPostSkeleton = () => {
  return (
    <div className="space-y-4">
      <Card className="border-border/60 bg-card/40">
        <CardHeader>
          <Skeleton className="mb-2 h-4 w-28 rounded-full" />
          <Skeleton className="mb-2 h-8 w-4/5 rounded-md" />
          <Skeleton className="h-4 w-1/2 rounded-md" />
        </CardHeader>
        <CardContent>
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="mt-2 h-4 w-11/12 rounded-md" />
        </CardContent>
      </Card>

      <Card className="border-border/60 bg-card/40">
        <CardHeader>
          <Skeleton className="h-5 w-28 rounded-md" />
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="rounded border border-border/60 bg-background/60 p-3">
              <Skeleton className="mb-2 h-4 w-32 rounded-md" />
              <Skeleton className="mb-2 h-4 w-full rounded-md" />
              <Skeleton className="h-4 w-2/3 rounded-md" />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};

export default CommunityPostPage;
