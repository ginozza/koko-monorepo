import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Clock, Code, FileText, GraduationCap, ListChecks, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface CoursePreviewProps {
  courseId: string;
  open: boolean;
  onClose: () => void;
}

const activityIcon: Record<string, typeof FileText> = {
  reading: FileText, mcq: ListChecks, true_false: ListChecks,
  fill_blank: FileText, short_answer: FileText, output_prediction: Code,
  matching: ListChecks, code: Code, lab: Code, video: Video,
};

const activityLabel: Record<string, string> = {
  reading: "Lectura", mcq: "Pregunta", true_false: "V/F",
  fill_blank: "Fill in", short_answer: "Respuesta corta", output_prediction: "Prediccion",
  matching: "Emparejar", code: "Codigo", lab: "Laboratorio", video: "Video",
};

export function CoursePreview({ courseId, open, onClose }: CoursePreviewProps) {
  const [course, setCourse] = useState<Record<string, unknown> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !courseId) return;
    setLoading(true);
    setError("");
    fetch("/api/instructor/content/catalog", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r)))
      .then((courses: Array<Record<string, unknown>>) => {
        const found = courses.find((c) => c.id === courseId);
        if (found) setCourse(found);
        else setError("Curso no encontrado en el catalogo.");
      })
      .catch(() => setError("Error al cargar el catalogo."))
      .finally(() => setLoading(false));
  }, [open, courseId]);

  const classes = (course?.classes as Array<Record<string, unknown>>) || [];

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-4xl max-h-[85vh] bg-background/95 border-border/50">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Vista previa del curso
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-8 w-64" />
            <Skeleton className="h-4 w-96" />
            <Skeleton className="h-40 w-full rounded-xl" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : course ? (
          <ScrollArea className="max-h-[65vh] pr-2">
            {/* Course metadata */}
            <div className="mb-4 rounded-xl border border-border/30 bg-background/40 p-4">
              <h2 className="text-lg font-bold text-foreground">{String(course.title || "")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{String(course.subtitle || "")}</p>
              <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1">
                  <BookOpen className="h-3.5 w-3.5" /> Dominio: {String(course.domain || "")}
                </span>
                <span className="inline-flex items-center gap-1">
                  <GraduationCap className="h-3.5 w-3.5" /> {String(course.tier === "pro" ? "Pro" : "Base")}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" /> {String(course.estimatedHours || 0)} horas
                </span>
                <span>XP: {String(course.completionXP || 0)}</span>
                <span>Nivel: {String(course.level || "Intermedio")}</span>
                <span>Estado: {String(course.status || "")}</span>
              </div>
              {course.skills && (course.skills as string[]).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {(course.skills as string[]).map((s, i) => (
                    <Badge key={i} variant="outline" className="text-[10px]">{s}</Badge>
                  ))}
                </div>
              )}
              {course.whatYouWillLearn && (course.whatYouWillLearn as string[]).length > 0 && (
                <div className="mt-2">
                  <p className="text-xs font-semibold text-muted-foreground mb-1">Que aprenderas:</p>
                  <ul className="list-disc pl-4 text-xs text-muted-foreground space-y-0.5">
                    {(course.whatYouWillLearn as string[]).map((item, i) => <li key={i}>{item}</li>)}
                  </ul>
                </div>
              )}
            </div>

            {/* Classes */}
            <div className="space-y-3">
              {classes.map((cls, ci) => {
                const clsTitle = String(cls.title || "");
                const clsSummary = String(cls.summary || "");
                const activities = (cls.activities as Array<Record<string, unknown>>) || [];
                const totalMins = activities.reduce((sum, a) => sum + (Number(a.estimatedMinutes) || 10), 0);
                return (
                  <div key={ci} className="rounded-xl border border-border/30 bg-background/40 p-4">
                    <div className="mb-2 flex items-start justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-foreground">
                          Clase {ci + 1}: {clsTitle || "Sin titulo"}
                        </h3>
                        {clsSummary && <p className="text-xs text-muted-foreground mt-0.5">{clsSummary}</p>}
                      </div>
                      <span className="text-xs text-muted-foreground shrink-0">{activities.length} actividades · {totalMins} min</span>
                    </div>
                    {activities.length > 0 && (
                      <div className="space-y-1.5">
                        {activities.map((act, ai) => {
                          const aType = String(act.type || "");
                          const Icon = activityIcon[aType] || FileText;
                          return (
                            <div key={ai} className="flex items-start gap-2 rounded-lg bg-background/60 px-3 py-2">
                              <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-medium text-foreground">
                                  {ai + 1}. {String(act.title || "Actividad")}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                  {activityLabel[aType] || aType} · {String(act.estimatedMinutes || 10)} min
                                </p>
                                {act.prompt && String(act.prompt) && (
                                  <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2 italic">
                                    {String(act.prompt)}
                                  </p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </ScrollArea>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
