import { BookOpen, Clock, Layers, GraduationCap, Save, Loader2 } from "lucide-react";

interface Props {
  course: Record<string, unknown>;
  saving: boolean;
  saved: boolean;
  isEdit?: boolean;
  onSave: () => void;
}

export function AICoursePreview({ course, saving, saved, isEdit, onSave }: Props) {
  const title = (course.title as string) || "Curso sin título";
  const subtitle = (course.subtitle as string) || "";
  const level = (course.level as string) || "Intermedio";
  const domain = (course.domain as string) || "";
  const hours = (course.estimatedHours as number) || 0;
  const classes = (course.classes as Array<Record<string, unknown>>) || [];
  const whatYouWillLearn = (course.whatYouWillLearn as string[]) || [];
  const skills = (course.skills as string[]) || [];
  const totalActivities = classes.reduce(
    (sum, c) => sum + ((c.activities as unknown[])?.length || 0),
    0,
  );

  return (
    <div className="rounded-xl border border-primary/30 bg-background/50 overflow-hidden">
      <div className="bg-primary/10 px-4 py-3 border-b border-primary/20">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold text-primary">{isEdit ? "Curso Actualizado" : "Curso Generado"}</span>
        </div>
      </div>

      <div className="p-4 space-y-3">
        <div>
          <h4 className="font-bold text-foreground">{title}</h4>
          {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {domain && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5">
              <GraduationCap className="h-3 w-3" /> {domain}
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5">
            {level}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5">
            <Layers className="h-3 w-3" /> {classes.length} clases
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5">
            <BookOpen className="h-3 w-3" /> {totalActivities} actividades
          </span>
          {hours > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5">
              <Clock className="h-3 w-3" /> ~{hours}h
            </span>
          )}
        </div>

        {whatYouWillLearn.length > 0 && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-1">Lo que aprenderás:</p>
            <ul className="text-xs text-muted-foreground space-y-0.5 list-disc list-inside">
              {whatYouWillLearn.slice(0, 5).map((item, i) => (
                <li key={i}>{item}</li>
              ))}
            </ul>
          </div>
        )}

        {skills.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {skills.map((s, i) => (
              <span key={i} className="text-[10px] bg-primary/10 text-primary rounded-full px-2 py-0.5">
                {s}
              </span>
            ))}
          </div>
        )}

        <div className="text-xs text-muted-foreground">
          <p className="font-semibold mb-1">Clases:</p>
          <ol className="list-decimal list-inside space-y-0.5">
            {classes.map((c, i) => (
              <li key={i} className="truncate">
                {c.title as string || `Clase ${i + 1}`}
                <span className="text-muted-foreground/60">
                  {" "}({((c.activities as unknown[])?.length || 0)} act.)
                </span>
              </li>
            ))}
          </ol>
        </div>

        <button
          onClick={onSave}
          disabled={saving || saved}
          className={`w-full flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
            saved
              ? "bg-green-500/20 text-green-600 cursor-not-allowed"
              : saving
                ? "bg-primary/50 text-primary-foreground cursor-not-allowed"
                : "bg-primary text-primary-foreground hover:bg-primary/90 shadow-md hover:shadow-lg"
          }`}
        >
          {saving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Guardando...
            </>
          ) : saved ? (
            <>
              <Save className="h-4 w-4" /> Guardado
            </>
          ) : (
            <>
              <Save className="h-4 w-4" /> {isEdit ? "Guardar Cambios" : "Guardar"}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
