import { checkoutKey, clearCheckoutKey, syncPayment } from "@/lib/billing";
import { useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  ExternalLink, Video, Clock, CalendarDays, Monitor,
  Plus, Edit, Trash2, Play, X, Loader2, Vote, CheckCircle2, CreditCard,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { StyledSelect } from "@/components/ui/StyledSelect";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth, User } from "@/contexts/AuthContext";
import { csrfHeaders } from "@/lib/csrf";
import { useSessionPoll } from "@/hooks/use-session-poll";

// Wompi Widget globals (loaded dynamically)
declare global {
  interface Window {
    WidgetCheckout: new (config: {
      currency: string;
      amountInCents: number;
      reference: string;
      publicKey: string;
      signature: { integrity: string };
      redirectUrl?: string;
      taxInCents?: { vat: number; consumption: number };
      customerData?: { email: string; fullName: string };
    }) => {
      open: (cb: (result: { transaction?: { id: string; status: string }; error?: { messages: string[] } }) => void) => void;
    };
  }
}

let wompiScriptPromise: Promise<void> | null = null;
const loadWompiScript = (): Promise<void> => {
  if (wompiScriptPromise) return wompiScriptPromise;
  if (document.querySelector('script[src="https://checkout.wompi.co/widget.js"]')) {
    wompiScriptPromise = Promise.resolve();
    return wompiScriptPromise;
  }
  wompiScriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.wompi.co/widget.js";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { wompiScriptPromise = null; reject(new Error("No se pudo cargar el widget de pago.")); };
    document.head.appendChild(s);
  });
  return wompiScriptPromise;
};

const API_URL = "/api";

type SessionPlatform = "meet" | "teams" | "skype" | "zoom" | "other";
type SessionStatus = "upcoming" | "live" | "ended";

type MentoringSession = {
  id: string;
  monitorId: string;
  monitorName: string;
  monitorUsername: string;
  courseId: string;
  courseIds?: string[];
  title: string;
  description: string;
  platform: SessionPlatform;
  sessionUrl: string;
  recordingUrl?: string;
  scheduledAt: string;
  durationMinutes: number;
  status: SessionStatus;
  pricePerSeat?: number;
};

const PLATFORM_OPTIONS: { value: SessionPlatform; label: string }[] = [
  { value: "meet", label: "Google Meet" },
  { value: "teams", label: "Microsoft Teams" },
  { value: "zoom", label: "Zoom" },
  { value: "skype", label: "Skype" },
  { value: "other", label: "Otra plataforma" },
];

type SessionFormState = {
  title: string;
  description: string;
  courseIds: string;
  platform: SessionPlatform;
  sessionUrl: string;
  scheduledAt: string;
  durationMinutes: string;
  pricePerSeat: string;
};

const emptyForm = (): SessionFormState => ({
  title: "", description: "", courseIds: "", platform: "meet",
  sessionUrl: "", scheduledAt: "", durationMinutes: "60", pricePerSeat: "0",
});

const sessionToForm = (s: MentoringSession): SessionFormState => ({
  title: s.title, description: s.description, courseIds: (s.courseIds && s.courseIds.length > 0 ? s.courseIds : (s.courseId ? [s.courseId] : [])).join(", "),
  platform: s.platform, sessionUrl: s.sessionUrl,
  scheduledAt: s.scheduledAt.slice(0, 16),
  durationMinutes: String(s.durationMinutes),
  pricePerSeat: String(s.pricePerSeat || 0),
});

const SessionFormModal = ({
  session, onClose, onSaved,
}: {
  session: MentoringSession | null;
  onClose: () => void;
  onSaved: (s: MentoringSession) => void;
}) => {
  const [form, setForm] = useState<SessionFormState>(session ? sessionToForm(session) : emptyForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const backdropRef = useRef<HTMLDivElement>(null);
  const isEdit = session !== null;

  const set = (field: keyof SessionFormState) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm(prev => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const body = {
        title: form.title.trim(),
        description: form.description.trim(),
        courseIds: form.courseIds.split(",").map((item) => item.trim()).filter(Boolean),
        platform: form.platform,
        sessionUrl: form.sessionUrl.trim(),
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        durationMinutes: parseInt(form.durationMinutes, 10) || 60,
        pricePerSeat: parseInt(form.pricePerSeat, 10) || 0,
      };
      const url = isEdit ? `${API_URL}/sessions/${session.id}` : `${API_URL}/sessions`;
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError((data as { error?: string }).error || "Error al guardar la sesión.");
        return;
      }
      const saved = await res.json() as MentoringSession;
      onSaved(saved);
      onClose();
    } catch {
      setError("No se pudo contactar el servidor.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      ref={backdropRef}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={e => { if (e.target === backdropRef.current) onClose(); }}
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-border/60 bg-card shadow-2xl">
        <div className="flex items-center justify-between border-b border-border/50 px-6 py-4">
          <h2 className="text-xl font-serif font-semibold text-foreground">
            {isEdit ? "Editar sesión" : "Agendar nueva sesión"}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1 text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="sf-title">Título de la sesión</Label>
            <Input id="sf-title" value={form.title} onChange={set("title")} required maxLength={120}
              placeholder="ej. Dudas de Compiladores — Sesión LR" />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sf-desc">Descripción</Label>
            <textarea
              id="sf-desc" value={form.description} onChange={set("description")}
              rows={3} maxLength={500}
              placeholder="Temas que se cubrirán, recomendaciones para los estudiantes..."
              className="bn-input h-auto resize-none text-sm py-2 w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="sf-course">IDs de rutas/cursos</Label>
              <Input id="sf-course" value={form.courseIds} onChange={set("courseIds")}
                placeholder="ej. gc-os, lp-compilers" maxLength={200} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sf-platform">Plataforma</Label>
              <StyledSelect id="sf-platform" value={form.platform} onChange={set("platform")}>
                {PLATFORM_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </StyledSelect>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sf-url">Enlace de la sesión</Label>
            <Input id="sf-url" type="url" value={form.sessionUrl} onChange={set("sessionUrl")}
              required placeholder="https://meet.google.com/..." />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="sf-at">Fecha y hora</Label>
              <Input id="sf-at" type="datetime-local" value={form.scheduledAt}
                onChange={set("scheduledAt")} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sf-dur">Duración (min)</Label>
              <Input id="sf-dur" type="number" min={15} max={480}
                value={form.durationMinutes} onChange={set("durationMinutes")} required />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="sf-price">Precio por asiento (COP) — solo aplica para Plan Base</Label>
            <Input id="sf-price" type="number" min={0} max={500000} step={100}
              value={form.pricePerSeat} onChange={set("pricePerSeat")}
              placeholder="0 = gratis para todos" />
            <p className="text-[11px] text-muted-foreground">
              Los usuarios Pro y Plus reservan gratis. Solo los usuarios con Plan Base pagan este precio.
            </p>
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
            <Button type="submit" disabled={saving}>
              {saving
                ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Guardando...</>
                : isEdit ? "Guardar cambios" : "Agendar sesión"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

const PollBanner = ({ session, user }: { session: MentoringSession; user: User | null }) => {
  const { poll, loading: pollLoading, castVote } = useSessionPoll(session.id);
  const [voting, setVoting] = useState(false);
  const [voteError, setVoteError] = useState("");

  if (pollLoading || !poll) return null;

  const isMonitor = user?.role === "admin" || user?.role === "instructor";
  const isPlus = user?.plan === "plus";
  const isPro = user?.plan === "pro";
  const canVote = isPro || isPlus || isMonitor;
  const hasVoted = !!poll.userVote;

  const handleVote = async (optionId: string) => {
    setVoteError("");
    setVoting(true);
    try {
      await castVote(optionId);
    } catch (e) {
      setVoteError(e instanceof Error ? e.message : "Error al votar");
    } finally {
      setVoting(false);
    }
  };

  if (poll.status === "resolved") {
    const winner = poll.options.reduce((best, o) => (o.weightedSum ?? 0) > (best.weightedSum ?? 0) ? o : best, poll.options[0]);
    return (
      <div className="border-t border-border/50 pt-3">
        <div className="flex items-center gap-2 text-sm text-success mb-1">
          <CheckCircle2 className="h-4 w-4" />
          <span className="font-medium">Encuesta resuelta</span>
        </div>
        <p className="text-xs text-muted-foreground">
          Sesión confirmada para {format(new Date(winner.scheduledAt), "d MMM, HH:mm", { locale: es })}
        </p>
      </div>
    );
  }

  return (
    <div className="border-t border-border/50 pt-3 space-y-2">
      <div className="flex items-center gap-2 text-sm text-accent">
        <Vote className="h-4 w-4" />
        <span className="font-medium">Votación de horarios</span>
      </div>
      {poll.options.map((opt) => {
        const isSelected = poll.userVote === opt.optionId;
        const pct = poll.totalVotes > 0 ? Math.round(((opt.voteCount ?? 0) / poll.totalVotes) * 100) : 0;
        return (
          <div key={opt.optionId} className="flex items-center gap-2">
            <button
              disabled={voting || hasVoted || !canVote}
              onClick={() => handleVote(opt.optionId)}
              className={`flex-1 text-left text-xs px-3 py-2 rounded-lg border transition-colors ${
                isSelected
                  ? "border-accent bg-accent/10 text-foreground"
                  : canVote && !hasVoted
                    ? "border-border hover:border-accent/50 cursor-pointer"
                    : "border-border/50 text-muted-foreground cursor-default"
              }`}
            >
              <span className="font-medium">{format(new Date(opt.scheduledAt), "EEEE d MMM, HH:mm", { locale: es })}</span>
              {hasVoted && (
                <span className="ml-2 text-[10px] text-muted-foreground">
                  {opt.voteCount ?? 0} votos ({pct}%) — {opt.weightedSum ?? 0} pts
                </span>
              )}
            </button>
          </div>
        );
      })}
      {!canVote && (
        <p className="text-[11px] text-muted-foreground text-center">
          Mejora a <a href="/billing" className="underline text-accent">Plan Pro o Plus</a> para votar
        </p>
      )}
      {canVote && !hasVoted && (
        <p className="text-[11px] text-muted-foreground text-center">
          Tu voto tiene peso {isPlus ? "2x (Plus)" : "1x (Pro)"}
        </p>
      )}
      {hasVoted && (
        <p className="text-[11px] text-success text-center">Ya has votado</p>
      )}
      {voteError && <p className="text-[11px] text-destructive text-center">{voteError}</p>}
    </div>
  );
};

const LiveMentoring = () => {
  const { user } = useAuth();
  const [sessions, setSessions] = useState<MentoringSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalSession, setModalSession] = useState<MentoringSession | "new" | null>(null);
  const [bookingState, setBookingState] = useState<Record<string, "idle" | "booking" | "booked" | "error">>({});

  const handleBook = async (sessionID: string) => {
    setBookingState((s) => ({ ...s, [sessionID]: "booking" }));
    try {
      const res = await fetch(`${API_URL}/sessions/${sessionID}/book`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
      });
      if (res.ok) {
        setBookingState((s) => ({ ...s, [sessionID]: "booked" }));
      } else {
        setBookingState((s) => ({ ...s, [sessionID]: "error" }));
      }
    } catch {
      setBookingState((s) => ({ ...s, [sessionID]: "error" }));
    }
  };

  const handlePayAndBook = async (sessionID: string) => {
    setBookingState((s) => ({ ...s, [sessionID]: "booking" }));
    try {
      const checkoutRes = await fetch(`${API_URL}/sessions/${sessionID}/checkout`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
      });
      if (!checkoutRes.ok) {
        const err = await checkoutRes.json().catch(() => ({}));
        throw new Error((err as { error?: string }).error || "Error al iniciar el pago");
      }
      const checkout = await checkoutRes.json() as { reference: string; amountInCents: number; signature: string; publicKey: string };

      await loadWompiScript();
      const widget = new window.WidgetCheckout({
        currency: "COP",
        amountInCents: checkout.amountInCents,
        reference: checkout.reference,
        publicKey: checkout.publicKey,
        signature: { integrity: checkout.signature },
        redirectUrl: window.location.origin + "/billing?reference=" + encodeURIComponent(checkout.reference),
        customerData: {
          email: user?.email || "",
          fullName: user?.name || "",
        },
      });

      widget.open((result) => {
        if (result.transaction?.status === "APPROVED") {
          setBookingState((s) => ({ ...s, [sessionID]: "booked" }));
          // Reload sessions to reflect booking
          fetch(`${API_URL}/sessions`, { credentials: "include" })
            .then(r => r.ok && r.json())
            .then(data => data && setSessions(data))
            .catch(() => {});
        } else {
          setBookingState((s) => ({ ...s, [sessionID]: "error" }));
        }
      });
    } catch (e) {
      setBookingState((s) => ({ ...s, [sessionID]: "error" }));
      console.error("Session checkout error:", e);
    }
  };

  useEffect(() => {
    const loadSessions = async () => {
      try {
        const sessRes = await fetch(`${API_URL}/sessions`, { credentials: "include" });
        if (sessRes.ok) setSessions((await sessRes.json()) || []);
      } catch (e) {
        console.error("Error fetching sessions", e);
      } finally {
        setLoading(false);
      }
    };
    loadSessions();
  }, []);

  const handleSaved = (saved: MentoringSession) => {
    setSessions(prev => {
      const idx = prev.findIndex(s => s.id === saved.id);
      if (idx >= 0) { const next = [...prev]; next[idx] = saved; return next; }
      return [saved, ...prev];
    });
  };

  const handleDelete = async (id: string) => {
    if (!confirm("¿Eliminar esta sesión?")) return;
    const res = await fetch(`${API_URL}/sessions/${id}`, { method: "DELETE", credentials: "include" });
    if (res.ok) setSessions(prev => prev.filter(s => s.id !== id));
  };

  if (loading) return <LiveMentoringSkeleton />;

  const isMonitor = user?.role === "admin" || user?.role === "instructor";
  const isProOrHigher = user?.plan === "pro" || user?.plan === "plus" || isMonitor;
  const isBase = user?.plan === "base";
  const isFreeTrial = user?.plan === "free_trial";
  const upcoming = sessions.filter(s => s.status === "upcoming" || s.status === "live");
  const past = sessions.filter(s => s.status === "ended");

  return (
    <div className="flex-1 bg-background">
      {modalSession !== null && (
        <SessionFormModal
          session={modalSession === "new" ? null : modalSession}
          onClose={() => setModalSession(null)}
          onSaved={handleSaved}
        />
      )}

      {isFreeTrial && (
        <div className="border-b border-primary/20 bg-primary/5 px-4 py-2.5">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <p className="text-sm text-foreground/80">
              <span className="font-semibold text-primary">Periodo de prueba</span> — Mejora a un plan Base, Pro o Plus para agendar sesiones de monitoría.
            </p>
            <Button asChild size="sm" className="shrink-0">
              <a href="/billing">Ver planes</a>
            </Button>
          </div>
        </div>
      )}
      {isBase && (
        <div className="border-b border-amber-500/20 bg-amber-500/5 px-4 py-2.5">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <p className="text-sm text-foreground/80">
              <span className="font-semibold text-amber-600">Plan Base</span> — Puedes agendar sesiones. El precio por sesión lo define cada monitor. Mejora a Pro o Plus para acceso gratuito ilimitado.
            </p>
            <Button asChild size="sm" className="shrink-0">
              <a href="/billing">Mejorar plan</a>
            </Button>
          </div>
        </div>
      )}

      <main className="flex-1 container mx-auto p-4 md:p-8 mt-16 max-w-6xl">
        <div className="mb-10 flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-serif font-bold text-foreground mb-3 tracking-tight">Mentorías Universitarias</h1>
            <p className="text-muted-foreground text-lg max-w-2xl leading-relaxed">
              Resuelve dudas de laboratorio y prepara tus parciales en sesiones guiadas por monitores.
            </p>
          </div>
          {isMonitor && (
            <Button onClick={() => setModalSession("new")} className="gap-2 shrink-0">
              <Plus className="h-4 w-4" />
              Agendar sesión
            </Button>
          )}
        </div>

        <section className="mb-16">
          <h2 className="text-2xl font-serif font-semibold text-foreground mb-6 flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-success animate-pulse" />
            Sesiones Próximas y En Vivo
          </h2>
          {upcoming.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-10 text-center bg-card/50">
              <CalendarDays className="mx-auto h-12 w-12 text-muted-foreground opacity-50 mb-4" />
              <p className="text-foreground font-medium mb-1">No hay sesiones programadas por ahora.</p>
              <p className="text-sm text-muted-foreground">Los monitores publicarán nuevos horarios pronto.</p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {upcoming.map(s => (
                <SessionCard key={s.id} session={s} user={user} isProOrHigher={isProOrHigher} isBase={isBase} isFreeTrial={isFreeTrial} bookingState={bookingState} onBook={handleBook} onPayAndBook={handlePayAndBook}
                  onEdit={() => setModalSession(s)} onDelete={() => handleDelete(s.id)} />
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="text-2xl font-serif font-semibold text-foreground mb-6 text-muted-foreground">Grabaciones Anteriores</h2>
          {past.length === 0 ? (
            <p className="text-muted-foreground">Aún no hay grabaciones disponibles.</p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {past.map(s => (
                <SessionCard key={s.id} session={s} user={user} isPast isProOrHigher={isProOrHigher}
                  onEdit={() => setModalSession(s)} onDelete={() => handleDelete(s.id)} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

const LiveMentoringSkeleton = () => (
  <div className="flex-1 bg-background">
    <main className="flex-1 container mx-auto p-4 md:p-8 mt-16 max-w-6xl">
      <div className="mb-10 flex items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl flex-1">
          <Skeleton className="h-10 w-80 rounded-md" />
          <Skeleton className="h-5 w-full rounded-md" />
        </div>
        <Skeleton className="hidden h-11 w-40 rounded-md md:block" />
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-border bg-card p-5 space-y-3">
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="h-7 w-5/6 rounded-md" />
            <Skeleton className="h-16 w-full rounded-md" />
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
        ))}
      </div>
    </main>
  </div>
);

// ── Card ──────────────────────────────────────────────────────────────────────
const getPlatformLabel = (p: SessionPlatform) => {
  switch (p) {
    case "meet": return "Google Meet";
    case "teams": return "Microsoft Teams";
    case "zoom": return "Zoom";
    case "skype": return "Skype";
    default: return "Plataforma Externa";
  }
};

const SessionCard = ({
  session, user, isPast = false, isProOrHigher = false, isBase = false, isFreeTrial = false,
  bookingState = {}, onBook, onPayAndBook, onEdit, onDelete,
}: {
  session: MentoringSession;
  user: User | null;
  isPast?: boolean;
  isProOrHigher?: boolean;
  isBase?: boolean;
  isFreeTrial?: boolean;
  bookingState?: Record<string, "idle" | "booking" | "booked" | "error">;
  onBook?: (id: string) => void;
  onPayAndBook?: (id: string) => void;
  onEdit: () => void;
  onDelete: () => void;
}) => {
  const isOwner = user?.role === "admin" || session.monitorId === user?.id;
  const scheduledDate = new Date(session.scheduledAt);
  const linkedCourses = (session.courseIds && session.courseIds.length > 0 ? session.courseIds : (session.courseId ? [session.courseId] : []));

  return (
    <Card className="flex flex-col border border-border bg-card shadow-sm ring-shadow transition-transform hover:-translate-y-1 duration-200">
      <CardHeader className="pb-4">
        <div className="flex justify-between items-start mb-2">
          <Badge variant="outline" className={`font-mono font-medium text-xs ${
            session.status === "live" ? "border-success/50 bg-success/10 text-success" :
            session.status === "upcoming" ? "border-primary/30 bg-primary/5 text-primary" :
            "border-muted-foreground/30 text-muted-foreground bg-transparent"
          }`}>
            {session.status === "live" ? "EN VIVO" : session.status === "upcoming" ? "PROGRAMADA" : "FINALIZADA"}
          </Badge>
          {linkedCourses.length > 0 && (
            <Badge variant="secondary" className="bg-secondary text-secondary-foreground border-transparent text-xs">
              {linkedCourses.length === 1
                ? linkedCourses[0].replace("lp-", "").toUpperCase()
                : `${linkedCourses.length} cursos`}
            </Badge>
          )}
        </div>
        <CardTitle className="text-xl font-serif font-bold leading-tight line-clamp-2">{session.title}</CardTitle>
      </CardHeader>

      <CardContent className="flex-1 pb-4">
        <p className="text-sm text-muted-foreground line-clamp-3 mb-5 min-h-[60px]">{session.description}</p>
        <div className="space-y-2.5 text-sm text-foreground/80">
          <div className="flex items-center gap-2"><Monitor className="h-4 w-4 text-accent shrink-0" /><span className="font-medium">{session.monitorName}</span></div>
          <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-accent shrink-0" /><span>{format(scheduledDate, "EEEE, d 'de' MMMM", { locale: es })}</span></div>
          <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-accent shrink-0" /><span>{format(scheduledDate, "HH:mm")} · {session.durationMinutes} min</span></div>
          <div className="flex items-center gap-2"><Video className="h-4 w-4 text-accent shrink-0" /><span>{getPlatformLabel(session.platform)}</span></div>
        </div>
      </CardContent>

      <CardFooter className="pt-4 border-t border-border/50 flex flex-col gap-2">
        {isPast ? (
          session.recordingUrl ? (
            <Button asChild variant="outline" className="w-full">
              <a href={session.recordingUrl} target="_blank" rel="noreferrer">
                <Play className="h-4 w-4 mr-2" />Ver Grabación
              </a>
            </Button>
          ) : (
            <Button disabled variant="outline" className="w-full text-muted-foreground border-border">
              Grabación no disponible
            </Button>
          )
        ) : isProOrHigher ? (
          <Button asChild className="w-full">
            <a href={session.sessionUrl} target="_blank" rel="noreferrer">
              Unirse a sesión <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>
        ) : isBase ? (
          (() => {
            const state = bookingState?.[session.id];
            const hasPrice = session.pricePerSeat && session.pricePerSeat > 0;
            const price = hasPrice
              ? `$${session.pricePerSeat!.toLocaleString("es-CO")} COP`
              : "Gratis";
            if (state === "booked") {
              return <Button disabled className="w-full bg-emerald-600 hover:bg-emerald-600 text-white">Agendado</Button>;
            }
            if (hasPrice) {
              return (
                <Button
                  onClick={() => onPayAndBook?.(session.id)}
                  disabled={state === "booking"}
                  className="w-full"
                >
                  {state === "booking" ? (
                    <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Abriendo pago...</>
                  ) : (
                    <><CreditCard className="h-4 w-4 mr-2" />Pagar y Agendar — {price}</>
                  )}
                </Button>
              );
            }
            return (
              <Button
                onClick={() => onBook?.(session.id)}
                disabled={state === "booking"}
                className="w-full"
              >
                {state === "booking" ? "Agendando..." : `Agendar — ${price}`}
              </Button>
            );
          })()
        ) : (
          <Button asChild variant="outline" className="w-full border-primary/40 text-primary hover:bg-primary/10">
            <a href="/billing">
              Requiere un plan — Mejorar
            </a>
          </Button>
        )}

        {isOwner && (
          <div className="flex gap-2 w-full">
            <Button variant="ghost" size="sm" className="flex-1 text-muted-foreground hover:text-foreground" onClick={onEdit}>
              <Edit className="h-4 w-4 mr-2" />Editar
            </Button>
            <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 px-3" onClick={onDelete}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}

        <PollBanner session={session} user={user} />
      </CardFooter>
    </Card>
  );
};

export default LiveMentoring;
