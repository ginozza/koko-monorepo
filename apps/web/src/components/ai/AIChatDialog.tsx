import { useState, useRef, useEffect, type FormEvent } from "react";
import { X, Minimize2, Maximize2, Bot, Send, Loader2, Trash2, AlertCircle, Square, Expand, ChevronDown, ChevronRight } from "lucide-react";
import { useAIChat } from "@/hooks/useAIChat";
import { AIMessageBubble } from "./AIMessageBubble";
import { AIPDFUpload } from "./AIPDFUpload";
import { AICoursePreview } from "./AICoursePreview";
import { AIThinkingBlock } from "./AIThinkingBlock";
import { csrfHeaders } from "@/lib/csrf";

interface Props {
  open: boolean;
  onClose: () => void;
  currentCourse?: Record<string, unknown> | null;
  username?: string;
}

export function AIChatDialog({ open, onClose, currentCourse: externalCourse, username }: Props) {
  const {
    messages,
    isPending,
    error,
    currentCourse,
    currentCourses,
    streaming,
    setError,
    sendMessageStream,
    cancelStream,
    uploadPDF,
    resetSession,
    fetchSession,
    setCurrentCourse,
    setCurrentCourses,
  } = useAIChat();

  const [input, setInput] = useState("");
  const [minimized, setMinimized] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [hasPDF, setHasPDF] = useState(false);
  const [savingCourse, setSavingCourse] = useState(false);
  const [courseSaved, setCourseSaved] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [mode, setMode] = useState<"create" | "edit">(externalCourse ? "edit" : "create");
  const bodyRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Sync mode when externalCourse changes (e.g. user selects a course to edit after mount)
  useEffect(() => {
    if (externalCourse) setMode("edit");
  }, [externalCourse]);

  useEffect(() => {
    if (open) fetchSession();
  }, [open, fetchSession]);

  // Auto-scroll to bottom — use scrollTop for reliability with streaming
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages, streaming.content, streaming.thinking, currentCourse, currentCourses]);

  // Auto-save when a course is generated from uploaded markdown (create or edit mode)
  useEffect(() => {
    if (hasPDF && currentCourse && !savingCourse && !courseSaved) {
      handleSaveCourse(currentCourse);
    }
  }, [currentCourse, mode, hasPDF]);

  useEffect(() => {
    if (hasPDF && currentCourses && currentCourses.length > 0 && !savingCourse && !courseSaved) {
      handleSaveAllCourses();
    }
  }, [currentCourses, mode, hasPDF]);

  const handleUpload = async (file: File) => {
    const res = await uploadPDF(file);
    if (res) setHasPDF(true);
    return res;
  };

  const autoresize = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  };

  const handleSend = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isPending) return;

    const msg = input.trim();
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    await sendMessageStream(msg, mode, externalCourse?.id as string | undefined, mode === "edit" ? externalCourse ?? undefined : undefined);
  };

  const handleSaveCourse = async (course?: Record<string, unknown>) => {
    const target = course || currentCourse;
    if (!target) return;
    setSavingCourse(true);
    try {
      const existingRes = await fetch("/api/instructor/content/catalog", {
        credentials: "include",
        headers: csrfHeaders(),
      });
      let existingCourses: unknown[] = [];
      if (existingRes.ok) {
        existingCourses = (await existingRes.json()) as unknown[];
        if (!Array.isArray(existingCourses)) existingCourses = [];
      }

      // In edit mode, preserve the original course's ID and metadata
      const courseId = (mode === "edit" && externalCourse?.id)
        ? externalCourse.id as string
        : (target.id as string) || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const courseWithId = {
        ...target,
        id: courseId,
        status: (mode === "edit" && externalCourse?.status) ? externalCourse.status as string : "draft",
        createdAt: (mode === "edit" && externalCourse?.createdAt) ? externalCourse.createdAt as string : new Date().toISOString(),
        createdBy: (mode === "edit" && externalCourse?.createdBy) ? externalCourse.createdBy as string : username || "rocky",
        coMonitors: (target.coMonitors as string) ?? (externalCourse?.coMonitors as string) ?? "",
      };

      let updated: unknown[];
      if (mode === "edit" && externalCourse?.id) {
        // Replace the existing course in-place in the catalog
        const idx = existingCourses.findIndex(
          (c) => (c as Record<string, unknown>).id === externalCourse.id
        );
        if (idx >= 0) {
          existingCourses[idx] = courseWithId;
          updated = existingCourses;
        } else {
          // Fallback: course not found in catalog, append it
          updated = [...existingCourses, courseWithId];
        }
      } else {
        // Create mode: append as new course
        updated = [...existingCourses, courseWithId];
      }

      const res = await fetch("/api/instructor/content/catalog", {
        method: "PUT",
        credentials: "include",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setCurrentCourse(courseWithId);
      setCourseSaved(true);
      window.dispatchEvent(new Event("catalog-updated"));
    } catch (err) {
      setError("Error al guardar: " + (err instanceof Error ? err.message : "desconocido"));
    } finally {
      setSavingCourse(false);
    }
  };

  const handleSaveAllCourses = async () => {
    if (!currentCourses || currentCourses.length === 0) return;
    setSavingCourse(true);
    try {
      const existingRes = await fetch("/api/instructor/content/catalog", {
        credentials: "include",
        headers: csrfHeaders(),
      });
      let existing: unknown[] = [];
      if (existingRes.ok) {
        existing = (await existingRes.json()) as unknown[];
        if (!Array.isArray(existing)) existing = [];
      }

      for (const c of currentCourses) {
        const enriched = {
          ...c,
          id: (c.id as string) || `ai-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          status: "draft",
          createdAt: new Date().toISOString(),
          createdBy: username || "rocky",
          coMonitors: "",
        };
        existing.push(enriched);
      }

      const res = await fetch("/api/instructor/content/catalog", {
        method: "PUT",
        credentials: "include",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify(existing),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setCourseSaved(true);
      window.dispatchEvent(new Event("catalog-updated"));
    } catch (err) {
      setError("Error al guardar: " + (err instanceof Error ? err.message : "desconocido"));
    } finally {
      setSavingCourse(false);
    }
  };

  if (!open) return null;

  // Container classes based on state
  const containerClass = minimized
    ? "fixed bottom-6 right-6 w-72 z-50"
    : expanded
      ? "fixed inset-0 z-50 flex flex-col"
      : "fixed bottom-6 right-6 w-[420px] max-w-[calc(100vw-2rem)] h-[600px] max-h-[calc(100vh-6rem)] z-50";

  return (
    <div className={`${containerClass} transition-all duration-200 flex flex-col bg-background border border-border/50 shadow-2xl ${expanded ? "" : "rounded-2xl"}`}>
      {/* Header */}
      <div className={`flex items-center justify-between px-4 py-3 shrink-0 ${expanded ? "border-b border-border/30" : "border-b border-border/50"}`}>
        <div className="flex items-center gap-2">
          {!expanded && (
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15">
              <Bot className="h-4 w-4 text-primary" />
            </div>
          )}
          <div>
            <p className="text-sm font-semibold">Rocky</p>
            <div className="flex items-center gap-1.5">
              {externalCourse ? (
                <span className="text-[10px] text-muted-foreground">
                  Editando: {externalCourse.title as string || "curso"}
                </span>
              ) : (
                <div className="flex rounded-lg bg-muted/50 p-0.5">
                  <button onClick={() => { setMode("create"); setCurrentCourse(null); setCurrentCourses(null); }} className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition ${mode === "create" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>Crear</button>
                  <button onClick={() => setMode("edit")} className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition ${mode === "edit" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>Editar</button>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {isPending && streaming.active && (
            <button
              onClick={cancelStream}
              className="rounded-lg p-1.5 text-red-400 hover:bg-red-500/10 transition"
              title="Detener generación"
            >
              <Square className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            onClick={resetSession}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted transition"
            title="Reiniciar sesión"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setExpanded(!expanded)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted transition"
            title={expanded ? "Reducir" : "Expandir"}
          >
            <Expand className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => setMinimized(!minimized)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted transition"
          >
            {minimized ? <Maximize2 className="h-3.5 w-3.5" /> : <Minimize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted transition"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {!minimized && (
        <>
          {/* Body */}
          <div ref={bodyRef} className={`flex-1 overflow-y-auto px-3 py-4 space-y-3 ${expanded ? "max-w-3xl mx-auto w-full" : ""}`}>
            {messages.length === 0 && !currentCourse && !currentCourses && !streaming.active && (
              <div className="flex flex-col items-center justify-center h-full text-center gap-3 px-4">
                <Bot className="h-10 w-10 text-muted-foreground/40" />
                <div>
                  <p className="text-sm font-medium text-foreground">Rocky - Creador de Cursos</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Sube un archivo Markdown (.md) con el material del curso y yo extraeré las clases y actividades automáticamente.
                  </p>
                </div>
                {!hasPDF && (
                  <div className="w-full max-w-xs flex flex-col gap-3">
                    <AIPDFUpload onUpload={handleUpload} disabled={isPending} />
                    <button
                      onClick={() => setShowGuide(true)}
                      className="text-xs text-primary hover:underline"
                    >
                      Ver Guía de Formato Markdown
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Message list */}
            {messages.map((m, i) => (
              <AIMessageBubble key={i} message={m} />
            ))}

            {/* Streaming display — status lines are clickable to show raw stream */}
            {streaming.active && (
              <div className="flex flex-col gap-0.5">
                {streaming.thinking && (
                  <AIThinkingBlock content={streaming.thinking} isStreaming />
                )}
                {streaming.outputPhase && (
                  <StreamingStatus label="Generando estructura del curso..." content={streaming.content || streaming.thinking} />
                )}
                {!streaming.thinking && !streaming.outputPhase && (
                  <StreamingStatus label="Pensando..." content="" />
                )}
              </div>
            )}

            {isPending && !streaming.active && (
              <div className="flex justify-start">
                <div className="bg-muted/60 rounded-2xl rounded-bl-md px-4 py-3">
                  <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl bg-red-500/10 border border-red-500/20 px-3 py-2 text-xs text-red-400">
                <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <div>
                  <p>{error}</p>
                  <button onClick={() => setError(null)} className="underline mt-0.5">Cerrar</button>
                </div>
              </div>
            )}

            {/* Multiple courses preview */}
            {currentCourses && currentCourses.length > 0 && !streaming.active && (
              <div className="space-y-3">
                <p className="text-xs font-medium text-muted-foreground">
                  {currentCourses.length} cursos generados:
                </p>
                {currentCourses.map((c, i) => (
                  <AICoursePreview
                    key={i}
                    course={c}
                    saving={savingCourse}
                    saved={courseSaved}
                    onSave={() => handleSaveCourse(c)}
                  />
                ))}
                <button
                  onClick={handleSaveAllCourses}
                  disabled={savingCourse || courseSaved}
                  className={`w-full flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
                    courseSaved
                      ? "bg-emerald-600/20 text-emerald-400 cursor-default"
                      : "bg-primary text-primary-foreground hover:bg-primary/90"
                  }`}
                >
                  {courseSaved ? "Guardado" : `Guardar todos (${currentCourses.length})`}
                </button>
              </div>
            )}

            {/* Single course preview */}
            {currentCourse && !currentCourses && !streaming.active && (
              <AICoursePreview
                course={currentCourse}
                saving={savingCourse}
                saved={courseSaved}
                isEdit={mode === "edit"}
                onSave={() => handleSaveCourse()}
              />
            )}

          </div>

          {/* Input */}
          <div className={`border-t border-border/30 bg-background shrink-0 ${expanded ? "" : ""}`}>
            <form
              onSubmit={handleSend}
              className={`flex items-end gap-2 px-3 py-2.5 ${expanded ? "max-w-3xl mx-auto w-full" : ""}`}
            >
            <label className="cursor-pointer rounded-lg p-1.5 text-muted-foreground hover:bg-muted transition shrink-0 mb-0.5" title="Adjuntar PDF">
              <input
                type="file"
                accept=".pdf,.md,.markdown"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleUpload(file);
                }}
              />
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
              </svg>
            </label>
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                autoresize();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={hasPDF || messages.length > 0 ? "Escribe un mensaje..." : "O escribe qué curso quieres crear..."}
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground/60 resize-none min-h-[24px] max-h-[200px] py-0.5"
              rows={1}
              disabled={isPending}
            />
            <button
              type="submit"
              disabled={!input.trim() || isPending}
              className="rounded-lg p-1.5 text-primary hover:bg-primary/10 transition disabled:opacity-30 shrink-0 mb-0.5"
            >
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
            </form>
          </div>
        </>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-background/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-2xl bg-background border border-border shadow-2xl rounded-2xl overflow-hidden flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
              <h3 className="font-semibold text-sm">Guía de Formato Markdown</h3>
              <button onClick={() => setShowGuide(false)} className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted transition">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-sm text-muted-foreground">
              <p>El sistema extrae <strong>clases</strong> y <strong>actividades</strong> basándose en los encabezados y etiquetas del Markdown. Sigue esta estructura estricta:</p>
              
              <div className="bg-muted/30 p-4 rounded-xl border border-border/50 font-mono text-xs whitespace-pre-wrap text-foreground overflow-x-auto">
{`## Clase 1: Decisiones en Código

### Lectura: Del Papel Cuadriculado
**Tipo:** reading
**Minutos estimados:** 25

Contenido de la lectura aquí...

### Ejercicio: Clasificador de procesos
**Tipo:** code
**Minutos estimados:** 20
**Lenguaje:** c
**Enunciado:** Un planificador simplificado...
**Entrada de ejemplo:** 750
**Salida esperada:** Prioridad: ALTA
**Casos de prueba adicionales:**
- Entrada: \`1500\` -> Salida: \`Prioridad: URGENTE\`
- Entrada: \`50\` -> Salida: \`Prioridad: BAJA\`
**Código inicial (opcional):**
\`\`\`c
int main() { return 0; }
\`\`\`

### Ejercicio: Evaluando la verdad en C
**Tipo:** mcq
**Minutos estimados:** 5
**Pregunta:** ¿Cuál de las siguientes expresiones se evalúa como falsa?
**Opciones:**
- A) if (-1)
- B) if (0)
**Correcta:** B
**Explicación:** En C, el cero es falso.`}
              </div>

              <p><strong>IMPORTANTE:</strong> Las propiedades usan <code className="bg-muted/50 px-1 py-0.5 rounded">**Clave:** valor</code>. Opciones aceptan <code className="bg-muted/50 px-1 py-0.5 rounded">- A) texto</code> en una línea o varias. Respuesta correcta: letra, texto exacto, o <code className="bg-muted/50 px-1 py-0.5 rounded">Verdadero</code>/<code className="bg-muted/50 px-1 py-0.5 rounded">Falso</code>.</p>
              <p><strong>Tipos de actividad soportados:</strong> reading, mcq, true_false, output_prediction, short_answer, code, matching, fill_blank, project, exam.</p>
              <p className="mt-2"><strong>Lenguajes para código:</strong> <code className="bg-muted/50 px-1 py-0.5 rounded">python</code> <code className="bg-muted/50 px-1 py-0.5 rounded">c</code> <code className="bg-muted/50 px-1 py-0.5 rounded">cpp</code> <code className="bg-muted/50 px-1 py-0.5 rounded">rust</code></p>
              <p className="mt-1"><strong>Perfiles de ejecución:</strong> <code className="bg-muted/50 px-1 py-0.5 rounded">minimal</code> (Alpine, sin POSIX), <code className="bg-muted/50 px-1 py-0.5 rounded">posix</code> (Alpine + POSIX), <code className="bg-muted/50 px-1 py-0.5 rounded">libs</code> (Debian, más librerías), <code className="bg-muted/50 px-1 py-0.5 rounded">posix-libs</code> (Debian + POSIX completo).</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


function StreamingStatus({ label, content }: { label: string; content: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        onClick={() => setOpen(!open)}
        className="text-[11px] text-muted-foreground/40 hover:text-muted-foreground/60 transition flex items-center gap-1.5 cursor-pointer"
      >
        {open ? (
          <ChevronDown className="h-3 w-3 shrink-0" />
        ) : (
          <ChevronRight className="h-3 w-3 shrink-0" />
        )}
        <Loader2 className="h-3 w-3 animate-spin shrink-0" />
        {label}
      </button>
      {open && content && (
        <p className="mt-1 pl-5 text-[11px] text-muted-foreground/30 whitespace-pre-wrap leading-relaxed">
          {content}
        </p>
      )}
    </div>
  );
}
