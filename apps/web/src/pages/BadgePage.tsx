import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { ExternalLink, Printer } from "lucide-react";

type BadgeAssertion = {
  id: string; badgeClassId: string; userId: string;
  courseId: string;
  userName: string; userEmail: string; issuedOn: string;
  badgeClass: { id: string; name: string; description: string;
    issuerName: string; issuerUrl: string; courseId: string; };
};

type MonitorProfile = { id: string; name: string; username: string; avatarPreset: number; };

const BadgePage = () => {
  const { assertionId } = useParams<{ assertionId: string }>();
  const { user } = useAuth();
  const [assertion, setAssertion] = useState<BadgeAssertion | null>(null);
  const [courseTitle, setCourseTitle] = useState("");
  const [hours, setHours] = useState(0);
  const [monitors, setMonitors] = useState<MonitorProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!assertionId) return;
    (async () => {
      const res = await fetch(`/api/badges/${assertionId}/view`);
      if (!res.ok) { setLoading(false); return; }
      const data: BadgeAssertion = await res.json();
      setAssertion(data);
      // assertion.courseId is the real guided course ID stored at badge issuance time.
      // badgeClass.courseId is the learning path ID (lp-os, lp-compilers, etc.) — used only as fallback.
      const assertionCourseId = data?.courseId || "";
      const badgeClassCourseId = data?.badgeClass?.courseId || "";

      const coursesRes = await fetch("/api/guided-courses").catch(() => null);
      const coursesData = coursesRes?.ok ? await coursesRes.json() : null;
      const courses = coursesData?.items || (Array.isArray(coursesData) ? coursesData : []);

      // Use the assertion's direct courseId first (exact match), then fall back to matching by learningPathId
      const matched = (assertionCourseId
        ? courses.find((c: { id?: string }) => c.id === assertionCourseId)
        : undefined)
        || courses.find((c: { learningPathId?: string }) => c.learningPathId === badgeClassCourseId);

      const realCourseId = matched?.id || assertionCourseId || badgeClassCourseId;
      // Use the matched course title, or fall back to badgeClass.name (never guess a wrong course)
      setCourseTitle(matched?.title || data.badgeClass.name);
      const [metaRes, monRes] = await Promise.all([
        fetch(`/api/public/courses/${realCourseId}/metadata`).catch(() => null),
        fetch(`/api/public/courses/${realCourseId}/monitors`).catch(() => null),
      ]);
      if (metaRes?.ok) { const meta = await metaRes.json(); if (meta?.estimatedDurationHours > 0) setHours(meta.estimatedDurationHours); }
      if (monRes?.ok) setMonitors(await monRes.json());
      setLoading(false);
    })();
  }, [assertionId]);

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="w-full max-w-3xl space-y-4 p-8"><Skeleton className="h-6 w-64 mx-auto" /><Skeleton className="h-48 w-full rounded-xl" /></div>
      </div>
    );
  }

  if (!assertion) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="text-center"><h1 className="text-2xl font-bold text-foreground">Certificación no encontrada</h1><p className="mt-2 text-muted-foreground">Esta insignia no existe o fue revocada.</p><Button asChild className="mt-4" variant="outline"><Link to="/">Volver al inicio</Link></Button></div>
      </div>
    );
  }

  const completionDate = new Date(assertion.issuedOn);
  const months = ["enero","febrero","marzo","abril","mayo","junio","julio","agosto","septiembre","octubre","noviembre","diciembre"];
  const dateStr = `${completionDate.getDate()} de ${months[completionDate.getMonth()]} de ${completionDate.getFullYear()}`;
  const mainMonitor = monitors[0];
  const monitorName = mainMonitor?.name || mainMonitor?.username || "";

  const shareLinkedIn = () => {
    const url = `${window.location.origin}/badges/${assertionId}`;
    window.open(`https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(assertion.badgeClass.name)}&organizationName=Koko+Academy&issueYear=${completionDate.getFullYear()}&issueMonth=${completionDate.getMonth() + 1}&certUrl=${encodeURIComponent(url)}`, "_blank");
  };

  return (
    <div className="h-screen bg-background flex items-center justify-center p-4 print:p-0 print:h-auto">
      <div className="w-full h-full max-w-6xl max-h-[95vh] border-4 border-double border-primary/25 bg-card/40 flex flex-col justify-between px-8 md:px-16 py-6 md:py-8 relative overflow-hidden">

        {/* Decorative corners */}
        <div className="absolute top-0 left-0 w-12 h-12 border-t-[4px] border-l-[4px] border-primary/15 -translate-x-1 -translate-y-1" />
        <div className="absolute top-0 right-0 w-12 h-12 border-t-[4px] border-r-[4px] border-primary/15 translate-x-1 -translate-y-1" />
        <div className="absolute bottom-0 left-0 w-12 h-12 border-b-[4px] border-l-[4px] border-primary/15 -translate-x-1 translate-y-1" />
        <div className="absolute bottom-0 right-0 w-12 h-12 border-b-[4px] border-r-[4px] border-primary/15 translate-x-1 translate-y-1" />

        {/* Row 1: Logo + title */}
        <div className="flex items-center justify-between gap-6 border-b border-border/30 pb-5">
          <div className="flex items-center gap-3 shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-primary">
              <path d="M12 2a7.5 7.5 0 0 0-7.5 7.5v11.8l2.2-1.8 2.8 2.2 3-2.2 3 2.2 2.8-2.2 2.2 1.8V9.5A7.5 7.5 0 0 0 12 2z"/>
              <circle cx="9.5" cy="10.5" r="2.5" fill="currentColor"/><circle cx="14.5" cy="10.5" r="2.5" fill="currentColor"/>
            </svg>
            <div>
              <span className="text-lg font-serif font-bold text-foreground">Koko Academy</span>
              <p className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Certificado de finalización</p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">ID de verificación</p>
            <code className="text-[11px] bg-muted/40 px-2 py-0.5 rounded font-mono">{assertion.id}</code>
          </div>
        </div>

        {/* Row 2: Main content - horizontal layout */}
        <div className="flex-1 flex items-center gap-8 py-4">
          {/* Left: student name */}
          <div className="flex-1 text-center">
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground mb-2">Se otorga a</p>
            <p className="text-2xl md:text-3xl font-serif italic text-foreground border-b-2 border-primary/30 pb-2 px-4 inline-block">
              {assertion.userName || "Estudiante"}
            </p>
            <p className="mt-3 text-xs text-muted-foreground">Por haber completado exitosamente</p>
            <h1 className="text-lg md:text-xl font-serif font-bold text-foreground mt-1">{courseTitle}</h1>
            {hours > 0 && <p className="text-xs text-muted-foreground mt-1">Programa de {hours} horas</p>}
          </div>

          {/* Divider */}
          <div className="h-32 w-px bg-border/40 shrink-0" />

          {/* Right: details + signatures */}
          <div className="flex-1 space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Fecha</p>
                <p className="font-medium text-foreground">{dateStr}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Plataforma</p>
                <p className="font-medium text-foreground">kokoacademy.xyz</p>
              </div>
              <div className="col-span-2">
                <p className="text-[10px] uppercase tracking-[0.15em] text-muted-foreground">Descripción</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Demostró dominio de las competencias del plan de estudios completando todas las actividades, lecturas y evaluaciones.
                </p>
              </div>
            </div>

            {/* Signature */}
            <div className="flex items-end justify-center gap-8 pt-2">
              <div className="text-center min-w-[160px]">
                {(mainMonitor?.username === "jsimancas.monitor" || mainMonitor?.name?.toLowerCase().includes("juan simancas")) ? (
                  <img src="/signatures/firma-juan-simancas.svg" alt="Firma" className="h-12 mx-auto object-contain" />
                ) : (
                  <div className="h-12" />
                )}
                <div className="border-b-2 border-border/60 w-36 mx-auto" />
                <p className="text-[10px] text-muted-foreground mt-1">Firma</p>
                <p className="text-[10px] font-semibold text-foreground">Monitor responsable</p>
                <p className="text-xs text-muted-foreground font-serif italic mt-0.5">{monitorName || "—"}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Row 3: Actions */}
        <div className="flex items-center justify-center gap-3 border-t border-border/30 pt-4">
          {user?.id === assertion.userId && (
            <Button size="sm" onClick={shareLinkedIn} className="gap-1.5 text-xs h-8">
              <ExternalLink className="h-3 w-3" /> Agregar a LinkedIn
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => window.print()} className="gap-1.5 text-xs h-8">
            <Printer className="h-3 w-3" /> Imprimir
          </Button>
          <Button size="sm" variant="ghost" asChild className="text-xs h-8">
            <Link to="/">Inicio</Link>
          </Button>
        </div>
      </div>
    </div>
  );
};

export default BadgePage;
