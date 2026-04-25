import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { ExternalLink, Video, Clock, CalendarDays, Monitor, Link as LinkIcon, Edit, Trash2, Play } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import RetroAvatar from "@/components/profile/RetroAvatar";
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
};

const LiveMentoring = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [sessions, setSessions] = useState<MentoringSession[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const userRes = await fetch(`${API_URL}/auth/me`);
        if (!userRes.ok) {
          navigate("/login");
          return;
        }
        const userData = await userRes.json();
        setUser(userData);

        const sessionsRes = await fetch(`${API_URL}/sessions`);
        if (sessionsRes.ok) {
          const sessionsData = await sessionsRes.json();
          setSessions(sessionsData || []);
        }
      } catch (e) {
        console.error("Error fetching sessions data", e);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [navigate]);

  if (loading) {
    return <LiveMentoringSkeleton />;
  }

  const isMonitor = user?.role === "admin" || user?.role === "instructor";
  
  const upcomingSessions = sessions.filter(s => s.status === "upcoming" || s.status === "live");
  const pastSessions = sessions.filter(s => s.status === "ended");

  return (
    <div className="min-h-screen flex flex-col bg-parchment">
      {isMonitor ? <MonitorHeader user={user} /> : <PlatformHeader user={user} />}
      
      <main className="flex-1 container mx-auto p-4 md:p-8 mt-16 max-w-6xl">
        <div className="mb-10 flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-serif font-bold text-foreground mb-3 tracking-tight">Mentorías Universitarias</h1>
            <p className="text-warm-gray text-lg max-w-2xl leading-relaxed">
              Resuelve dudas de laboratorio y prepara tus parciales en sesiones guiadas por monitores. Únete mediante la plataforma indicada.
            </p>
          </div>
          {isMonitor && (
            <Button className="bg-terracotta text-white hover:bg-terracotta-hover ring-shadow">
              Agendar sesión
            </Button>
          )}
        </div>

        <section className="mb-16">
          <h2 className="text-2xl font-serif font-semibold text-foreground mb-6 flex items-center gap-2">
            <span className="h-3 w-3 rounded-full bg-success animate-pulse" />
            Sesiones Próximas y En Vivo
          </h2>
          
          {upcomingSessions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-cream-border p-10 text-center bg-ivory/50">
              <CalendarDays className="mx-auto h-12 w-12 text-warm-gray opacity-50 mb-4" />
              <p className="text-foreground font-medium mb-1">No hay sesiones programadas por ahora.</p>
              <p className="text-sm text-warm-gray">Los monitores publicarán nuevos horarios pronto.</p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {upcomingSessions.map(session => (
                <SessionCard key={session.id} session={session} user={user} />
              ))}
            </div>
          )}
        </section>

        <section>
          <h2 className="text-2xl font-serif font-semibold text-foreground mb-6 text-warm-gray">Grabaciones Anteriores</h2>
          
          {pastSessions.length === 0 ? (
            <p className="text-warm-gray">Aún no hay grabaciones disponibles.</p>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {pastSessions.map(session => (
                <SessionCard key={session.id} session={session} user={user} isPast />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

const LiveMentoringSkeleton = () => {
  return (
    <div className="min-h-screen flex flex-col bg-parchment">
      <header className="sticky top-0 z-40 border-b border-border/40 bg-background/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <div className="hidden items-center gap-1 lg:flex">
            <Skeleton className="h-8 w-20 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>
      </header>

      <main className="flex-1 container mx-auto p-4 md:p-8 mt-16 max-w-6xl">
        <div className="mb-10 flex items-center justify-between gap-6">
          <div className="space-y-4 max-w-2xl">
            <Skeleton className="h-10 w-80 max-w-full rounded-md" />
            <Skeleton className="h-5 w-full max-w-2xl rounded-md" />
            <Skeleton className="h-5 w-5/6 rounded-md" />
          </div>
          <Skeleton className="hidden h-11 w-40 rounded-md md:block" />
        </div>

        <section className="mb-16">
          <Skeleton className="mb-6 h-8 w-64 rounded-md" />
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="rounded-xl border border-cream-border bg-ivory p-5 shadow-sm ring-shadow">
                <div className="mb-4 flex items-start justify-between gap-3">
                  <Skeleton className="h-6 w-24 rounded-full" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <Skeleton className="mb-3 h-7 w-5/6 rounded-md" />
                <Skeleton className="mb-5 h-4 w-full rounded-md" />
                <Skeleton className="mb-2 h-4 w-3/4 rounded-md" />
                <Skeleton className="mb-2 h-4 w-2/3 rounded-md" />
                <Skeleton className="mb-5 h-4 w-1/2 rounded-md" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
            ))}
          </div>
        </section>

        <section>
          <Skeleton className="mb-6 h-8 w-56 rounded-md" />
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="rounded-xl border border-cream-border bg-ivory p-5 shadow-sm ring-shadow">
                <Skeleton className="mb-3 h-6 w-3/4 rounded-md" />
                <Skeleton className="mb-4 h-4 w-full rounded-md" />
                <Skeleton className="mb-2 h-4 w-2/3 rounded-md" />
                <Skeleton className="mb-2 h-4 w-1/2 rounded-md" />
                <Skeleton className="h-10 w-full rounded-md" />
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};

const SessionCard = ({ session, user, isPast = false }: { session: MentoringSession, user: SessionUser | null, isPast?: boolean }) => {
  const isOwner = user?.role === "admin" || session.monitorId === user?.id;
  const scheduledDate = new Date(session.scheduledAt);
  
  const getPlatformLabel = (p: SessionPlatform) => {
    switch (p) {
      case "meet": return "Google Meet";
      case "teams": return "Microsoft Teams";
      case "zoom": return "Zoom";
      case "skype": return "Skype";
      default: return "Plataforma Externa";
    }
  };

  return (
    <Card className="flex flex-col border border-cream-border bg-ivory shadow-sm ring-shadow transition-transform hover:-translate-y-1 duration-200">
      <CardHeader className="pb-4">
        <div className="flex justify-between items-start mb-2">
          <Badge variant="outline" className={`font-mono font-medium ${
            session.status === "live" ? "border-success/50 bg-success/10 text-success" : 
            session.status === "upcoming" ? "border-terracotta/30 bg-terracotta/5 text-terracotta" :
            "border-warm-gray/30 text-warm-gray bg-transparent"
          }`}>
            {session.status === "live" ? "EN VIVO" : 
             session.status === "upcoming" ? "PROGRAMADA" : "FINALIZADA"}
          </Badge>
          <Badge variant="secondary" className="bg-[#f0eee4] text-foreground border-transparent">
            {session.courseId.replace("lp-", "").toUpperCase()}
          </Badge>
        </div>
        <CardTitle className="text-xl font-serif font-bold leading-tight line-clamp-2" title={session.title}>
          {session.title}
        </CardTitle>
      </CardHeader>
      
      <CardContent className="flex-1 pb-4">
        <p className="text-sm text-warm-gray line-clamp-3 mb-5 min-h-[60px]">
          {session.description}
        </p>
        
        <div className="space-y-3 text-sm text-foreground/80">
          <div className="flex items-center gap-2">
            <Monitor className="h-4 w-4 text-terracotta" />
            <span className="font-medium">{session.monitorName}</span>
          </div>
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-terracotta" />
            <span>{format(scheduledDate, "EEEE, d 'de' MMMM", { locale: es })}</span>
          </div>
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-terracotta" />
            <span>{format(scheduledDate, "HH:mm")} • {session.durationMinutes} min</span>
          </div>
          <div className="flex items-center gap-2">
            <Video className="h-4 w-4 text-terracotta" />
            <span>{getPlatformLabel(session.platform)}</span>
          </div>
        </div>
      </CardContent>
      
      <CardFooter className="pt-4 border-t border-cream-border/50 flex flex-wrap gap-2">
        {isPast ? (
          session.recordingUrl ? (
            <Button asChild variant="outline" className="w-full border-terracotta text-terracotta hover:bg-terracotta hover:text-white transition-colors">
              <a href={session.recordingUrl} target="_blank" rel="noreferrer">
                <Play className="h-4 w-4 mr-2" />
                Ver Grabación
              </a>
            </Button>
          ) : (
            <Button disabled variant="outline" className="w-full text-warm-gray border-cream-border">
              Grabación no disponible
            </Button>
          )
        ) : (
          <Button asChild className="flex-1 bg-terracotta text-white hover:bg-terracotta-hover">
            <a href={session.sessionUrl} target="_blank" rel="noreferrer">
              Unirse a sesión
              <ExternalLink className="ml-2 h-4 w-4" />
            </a>
          </Button>
        )}
        
        {isOwner && (
          <div className="flex gap-2 w-full mt-2">
            <Button variant="ghost" size="sm" className="flex-1 text-warm-gray hover:text-foreground">
              <Edit className="h-4 w-4 mr-2" />
              Editar
            </Button>
            <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10 px-3">
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        )}
      </CardFooter>
    </Card>
  );
};

export default LiveMentoring;
