import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  ExternalLink, Video, Clock, CalendarDays, Monitor,
  Plus, Edit, Trash2, Play, X, Loader2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import MonitorHeader from "@/components/layout/MonitorHeader";
import PlatformHeader from "@/components/layout/PlatformHeader";

const API_URL = "/api";

type SessionPlatform = "meet" | "teams" | "skype" | "zoom" | "other";
type SessionStatus = "upcoming" | "live" | "ended";

type MentoringSession = {
  id: string;
  monitorId: string;
  monitorName: string;
  monitorUsername: string;
  courseId: string;
  title: string;
  description: string;
  platform: SessionPlatform;
  sessionUrl: string;
  recordingUrl?: string;
  scheduledAt: string;
  durationMinutes: number;
  status: SessionStatus;
};

type SessionUser = {
  id: string;
  name: string;
  username: string;
  role: string;
  plan: string;
};

const PLATFORM_OPTIONS: { value: SessionPlatform; label: string }[] = [
  { value: "meet", label: "Google Meet" },
  { value: "teams", label: "Microsoft Teams" },
  { value: "zoom", label: "Zoom" },
  { value: "skype", label: "Skype" },
  { value: "other", label: "Otra plataforma" },
];

// ── Form types ────────────────────────────────────────────────────────────────
type SessionFormState = {
  title: string;
  description: string;
  courseId: string;
  platform: SessionPlatform;
  sessionUrl: string;
  scheduledAt: string;
  durationMinutes: string;
};

const emptyForm = (): SessionFormState => ({
  title: "", description: "", courseId: "", platform: "meet",
  sessionUrl: "", scheduledAt: "", durationMinutes: "60",
});

const sessionToForm = (s: MentoringSession): SessionFormState => ({
  title: s.title, description: s.description, courseId: s.courseId,
  platform: s.platform, sessionUrl: s.sessionUrl,
  scheduledAt: s.scheduledAt.slice(0, 16),
  durationMinutes: String(s.durationMinutes),
});

// ── Modal ─────────────────────────────────────────────────────────────────────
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
        courseId: form.courseId.trim(),
        platform: form.platform,
        sessionUrl: form.sessionUrl.trim(),
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        durationMinutes: parseInt(form.durationMinutes, 10) || 60,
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
              <Label htmlFor="sf-course">ID de la Ruta</Label>
              <Input id="sf-course" value={form.courseId} onChange={set("courseId")}
                placeholder="ej. lp-compilers" maxLength={60} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="sf-platform">Plataforma</Label>
              <select id="sf-platform" value={form.platform} onChange={set("platform")}
                className="bn-input h-10 text-sm w-full">
                {PLATFORM_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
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

// ── Página principal ──────────────────────────────────────────────────────────
const LiveMentoring = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [sessions, setSessions] = useState<MentoringSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalSession, setModalSession] = useState<MentoringSession | "new" | null>(null);

  useEffect(() => {
    const loadData = async () => {
      try {
        const userRes = await fetch(`${API_URL}/auth/me`, { credentials: "include" });
        if (!userRes.ok) { navigate("/login"); return; }
        setUser(await userRes.json());

        const sessRes = await fetch(`${API_URL}/sessions`, { credentials: "include" });
        if (sessRes.ok) setSessions((await sessRes.json()) || []);
      } catch (e) {
        console.error("Error fetching data", e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [navigate]);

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
  const isGuided = user?.plan === "guided" || isMonitor;
  const upcoming = sessions.filter(s => s.status === "upcoming" || s.status === "live");
  const past = sessions.filter(s => s.status === "ended");

  return (
    <div className="min-h-screen flex flex-col bg-parchment">
      {isMonitor ? <MonitorHeader user={user} /> : <PlatformHeader user={user} />}

      {modalSession !== null && (
        <SessionFormModal
          session={modalSession === "new" ? null : modalSession}
          onClose={() => setModalSession(null)}
          onSaved={handleSaved}
        />
      )}

      {/* Banner Plan Base */}
      {!isGuided && (
        <div className="border-b border-primary/20 bg-primary/5 px-4 py-2.5">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
            <p className="text-sm text-foreground/80">
              <span className="font-semibold text-primary">Plan Base</span> — Puedes ver las sesiones programadas, pero unirte requiere el Plan Guiado.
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
            <p className="text-warm-gray text-lg max-w-2xl leading-relaxed">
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
            <div className="rounded-xl border border-dashed border-cream-border p-10 text-center bg-ivory/50">
              <CalendarDays className="mx-auto h-12 w-12 text-warm-gray opacity-50 mb-4" />
              <p className="text-foreground font-medium mb-1">No hay sesiones programadas por ahora.</p>
              <p className="text-sm text-warm-gray">Los monitores publicarán nuevos horarios pronto.</p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {upcoming.map(s => (
                <SessionCard key={s.id} session={s} user={user} isGuided={isGuided}
                  onEdit={() => setModalSession(s)} onDelete={() => handleDelete(s.id)} />
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="text-2xl font-serif font-semibold text-foreground mb-6 text-warm-gray">Grabaciones Anteriores</h2>
          {past.length === 0 ? (
            <p className="text-warm-gray">Aún no hay grabaciones disponibles.</p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {past.map(s => (
                <SessionCard key={s.id} session={s} user={user} isPast isGuided={isGuided}
                  onEdit={() => setModalSession(s)} onDelete={() => handleDelete(s.id)} />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

// ── Skeleton ──────────────────────────────────────────────────────────────────
const LiveMentoringSkeleton = () => (
  <div className="min-h-screen flex flex-col bg-parchment">
    <header className="sticky top-0 z-40 border-b border-border/40 bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 md:px-8">
        <Skeleton className="h-8 w-28 rounded-lg" />
        <Skeleton className="h-9 w-36 rounded-md" />
      </div>
    </header>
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
          <div key={i} className="rounded-xl border border-cream-border bg-ivory p-5 space-y-3">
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
  session, user, isPast = false, isGuided = false, onEdit, onDelete,
}: {
  session: MentoringSession;
  user: SessionUser | null;
  isPast?: boolean;
  isGuided?: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) => {
  const isOwner = user?.role === "admin" || session.monitorId === user?.id;
  const scheduledDate = new Date(session.scheduledAt);

  return (
    <Card className="flex flex-col border border-cream-border bg-ivory shadow-sm ring-shadow transition-transform hover:-translate-y-1 duration-200">
      <CardHeader className="pb-4">
        <div className="flex justify-between items-start mb-2">
          <Badge variant="outline" className={`font-mono font-medium text-xs ${
            session.status === "live" ? "border-success/50 bg-success/10 text-success" :
            session.status === "upcoming" ? "border-primary/30 bg-primary/5 text-primary" :
            "border-warm-gray/30 text-warm-gray bg-transparent"
          }`}>
            {session.status === "live" ? "EN VIVO" : session.status === "upcoming" ? "PROGRAMADA" : "FINALIZADA"}
          </Badge>
          {session.courseId && (
            <Badge variant="secondary" className="bg-[#f0eee4] text-foreground border-transparent text-xs">
              {session.courseId.replace("lp-", "").toUpperCase()}
            </Badge>
          )}
        </div>
        <CardTitle className="text-xl font-serif font-bold leading-tight line-clamp-2">{session.title}</CardTitle>
      </CardHeader>

      <CardContent className="flex-1 pb-4">
        <p className="text-sm text-warm-gray line-clamp-3 mb-5 min-h-[60px]">{session.description}</p>
        <div className="space-y-2.5 text-sm text-foreground/80">
          <div className="flex items-center gap-2"><Monitor className="h-4 w-4 text-accent shrink-0" /><span className="font-medium">{session.monitorName}</span></div>
          <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-accent shrink-0" /><span>{format(scheduledDate, "EEEE, d 'de' MMMM", { locale: es })}</span></div>
          <div className="flex items-center gap-2"><Clock className="h-4 w-4 text-accent shrink-0" /><span>{format(scheduledDate, "HH:mm")} · {session.durationMinutes} min</span></div>
          <div className="flex items-center gap-2"><Video className="h-4 w-4 text-accent shrink-0" /><span>{getPlatformLabel(session.platform)}</span></div>
        </div>
      </CardContent>

      <CardFooter className="pt-4 border-t border-cream-border/50 flex flex-col gap-2">
        {isPast ? (
          session.recordingUrl ? (
            <Button asChild variant="outline" className="w-full">
              <a href={session.recordingUrl} target="_blank" rel="noreferrer">
                <Play className="h-4 w-4 mr-2" />Ver Grabación
              </a>
            </Button>
          ) : (
            <Button disabled variant="outline" className="w-full text-warm-gray border-cream-border">
              Grabación no disponible
            </Button>
          )
        ) : isGuided ? (
          <Button asChild className="w-full">
            <a href={session.sessionUrl} target="_blank" rel="noreferrer">
              Unirse a sesión <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>
        ) : (
          <Button asChild variant="outline" className="w-full border-primary/40 text-primary hover:bg-primary/10">
            <a href="/billing">
              Requiere Plan Guiado — Mejorar
            </a>
          </Button>
        )}

        {isOwner && (
          <div className="flex gap-2 w-full">
            <Button variant="ghost" size="sm" className="flex-1 text-warm-gray hover:text-foreground" onClick={onEdit}>
              <Edit className="h-4 w-4 mr-2" />Editar
            </Button>
            <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 px-3" onClick={onDelete}>
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}
      </CardFooter>
    </Card>
  );
};

export default LiveMentoring;
