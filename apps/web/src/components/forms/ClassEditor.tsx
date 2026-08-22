import { useMemo, useRef, useState } from "react";
import Editor from "@monaco-editor/react";
import hljs from "highlight.js";
import "highlight.js/styles/github-dark.css";
import katex from "katex";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, ArrowLeft, Check, GripVertical, Loader2, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { StyledSelect } from "@/components/ui/StyledSelect";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

/* ─── Copied types & helpers from ContentManagement.tsx ─── */

type CodeLanguage = "python" | "c";
type RuntimeProfile = "minimal" | "posix" | "libs" | "posix-libs";

type ExamQuestion = {
  id: string; statement: string; options: string[]; correctIndex: number;
};

type ActivityDraft = {
  id: string; title: string; type: string; prompt: string; estimatedMinutes?: number;
  readingContent: string; language: CodeLanguage; runtimeProfile: RuntimeProfile;
  requiresPosix: boolean; requiresLibraries: boolean; starterCode: string;
  expectedOutput: string; options: string[]; correctIndex: number; correctIndexes: number[]; optionExplanations: string[]; explicitExplanation: string;
  trueFalseAnswer: boolean; blankAnswer: string; shortAnswer: string;
  predictionCode: string; predictionOutput: string;
  matchingPairs: { id: string; left: string; right: string }[];
  testCases: { id: string; input: string; expectedOutput: string; hidden: boolean }[];
  bunnyVideoId: string; videoUrl: string;
  examMode?: "mcq" | "code";
  examQuestions?: ExamQuestion[];
  libraries?: string[];
};

type ClassDraft = {
  id: string; title: string; summary: string; activities: ActivityDraft[];
};

type CourseDraft = {
  id: string; title: string; subtitle: string; videoUrl: string; domain: string; tier: string;
  estimatedHours: number; completionXP: number; status: string; createdBy: string;
  coMonitors?: string; createdAt: string; whatYouWillLearn?: string[]; skills?: string[];
  level?: string; classes: ClassDraft[];
};

const nowID = () => `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;

const emptyActivity = (type: string): ActivityDraft => ({
  id: `activity-${nowID()}`, title: "Actividad nueva", type, prompt: "", estimatedMinutes: 10,
  readingContent: "", language: "python", runtimeProfile: "minimal", requiresPosix: false,
  requiresLibraries: false, starterCode: "", expectedOutput: "", options: ["", ""],
  correctIndex: 0, correctIndexes: [0], optionExplanations: [], explicitExplanation: "", trueFalseAnswer: true, blankAnswer: "",
  shortAnswer: "", predictionCode: "", predictionOutput: "",
  matchingPairs: [{ id: `pair-${nowID()}`, left: "", right: "" }, { id: `pair-${nowID()}`, left: "", right: "" }],
  testCases: [{ id: `case-${nowID()}`, input: "", expectedOutput: "", hidden: false }],
  bunnyVideoId: "", videoUrl: "",
});

const monacoLang = (language: CodeLanguage): "python" | "c" => language === "c" ? "c" : "python";

const profileFlagsByRuntime: Record<RuntimeProfile, { requiresPosix: boolean; requiresLibraries: boolean }> = {
  minimal: { requiresPosix: false, requiresLibraries: false },
  posix: { requiresPosix: true, requiresLibraries: false },
  libs: { requiresPosix: false, requiresLibraries: true },
  "posix-libs": { requiresPosix: true, requiresLibraries: true },
};

const runtimeProfileLabel: Record<RuntimeProfile, string> = {
  minimal: "Minimal (sin POSIX y sin librerias extra)",
  posix: "POSIX (sin librerias extra)",
  libs: "Con librerias (sin POSIX)",
  "posix-libs": "POSIX + librerias",
};

const deriveRuntimeProfile = (posix: boolean, libs: boolean): RuntimeProfile => {
  if (posix && libs) return "posix-libs";
  if (posix) return "posix";
  if (libs) return "libs";
  return "minimal";
};

const activityTypeLabel: Record<string, string> = {
  reading: "Lectura", mcq: "Pregunta", true_false: "Verdadero/Falso",
  fill_blank: "Fill in", short_answer: "Respuesta corta", output_prediction: "Prediccion de salida",
  matching: "Emparejar", code: "Codigo", lab: "Laboratorio", video: "Video",
  exam: "Examen", project: "Proyecto", forum: "Foro",
};

const allowedTypesByTier = (tier: string): string[] => {
  if (tier === "pro") return ["reading", "video", "mcq", "true_false", "fill_blank", "short_answer", "output_prediction", "matching", "code", "lab", "forum", "exam", "project"];
  return ["reading", "mcq", "true_false", "fill_blank", "short_answer", "output_prediction", "matching", "code", "lab", "forum"];
};

const parseMarkdownPreviewBlocks = (markdown?: string) => {
  if (!markdown) return { blocks: [], latex: [] };
  
  let raw = markdown;
  const latex: string[] = [];
  raw = raw.replace(/\$\$\$([\s\S]+?)\$\$\$/g, (match, expr) => {
    const isBlock = /\n/.test(expr);
    try {
      const rendered = katex.renderToString(expr.trim(), {
        displayMode: isBlock,
        throwOnError: false,
        output: "html",
      });
      latex.push(rendered);
      return `__LATEX_TOKEN_${latex.length - 1}__`;
    } catch {
      latex.push(match);
      return `__LATEX_TOKEN_${latex.length - 1}__`;
    }
  });

  const lines = raw.replace(/\r/g, "").split("\n");
  const blocks: { type: string; text?: string; items?: string[]; lang?: string; header?: string[]; rows?: string[][] }[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]; const t = line.trim();
    if (!t) { i++; continue; }
    // code block
    if (t.startsWith("```")) { const lang = t.replace(/^```\s*/, "").trim() || undefined; const code: string[] = []; i++; while (i < lines.length && !lines[i].trim().startsWith("```")) { code.push(lines[i]); i++; } blocks.push({ type: "code", text: code.join("\n"), lang }); i++; continue; }
    // horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(t)) { blocks.push({ type: "hr" }); i++; continue; }
    // headings
    if (t.startsWith("#### ")) { blocks.push({ type: "h4", text: t.replace(/^####\s+/, "") }); i++; continue; }

    if (t.startsWith("### ")) { blocks.push({ type: "h3", text: t.replace(/^###\s+/, "") }); i++; continue; }
    if (t.startsWith("## ")) { blocks.push({ type: "h2", text: t.replace(/^##\s+/, "") }); i++; continue; }
    if (t.startsWith("# ")) { blocks.push({ type: "h1", text: t.replace(/^#\s+/, "") }); i++; continue; }
    // blockquote
    if (t.startsWith("> ")) { const qlines: string[] = []; while (i < lines.length && lines[i].trim().startsWith("> ")) { qlines.push(lines[i].replace(/^>\s?/, "").trim()); i++; } blocks.push({ type: "blockquote", text: qlines.join(" ") }); continue; }
    // unordered list
    if (/^[-*]\s+/.test(t)) { const items: string[] = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*[-*]\s+/, "").trim()); i++; } blocks.push({ type: "ul", items }); continue; }
    // ordered list
    if (/^\d+\.\s+/.test(t)) { const items: string[] = []; while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*\d+\.\s+/, "").trim()); i++; } blocks.push({ type: "ol", items }); continue; }
    // table
    if (t.startsWith("|") && t.endsWith("|")) {
      const tableRows: string[][] = [];
      while (i < lines.length) {
        const tt = lines[i].trim();
        if (!tt) { i++; continue; }
        if (!tt.startsWith("|") || !tt.endsWith("|")) break;
        tableRows.push(tt.split("|").slice(1, -1).map(c => c.trim())); i++;
      }
      if (tableRows.length >= 2) {
        const header = tableRows[0];
        const bodyRows = tableRows.filter((_, idx) => idx > 0 && !/^[-:|\s]+$/.test(tableRows[idx].join("")));
        blocks.push({ type: "table", header, rows: bodyRows });
      }
      continue;
    }
    // paragraph
    const plines = [t]; i++; while (i < lines.length && lines[i].trim() && !/^#{1,4}\s+/.test(lines[i].trim()) && !/^\s*[-*]\s+/.test(lines[i]) && !/^\s*\d+\.\s+/.test(lines[i]) && !lines[i].trim().startsWith("```") && !lines[i].trim().startsWith("> ") && !lines[i].trim().startsWith("|") && !/^(-{3,}|\*{3,}|_{3,})\s*$/.test(lines[i].trim())) { plines.push(lines[i].trim()); i++; }
    blocks.push({ type: "p", text: plines.join(" ") });
  }
  return { blocks, latex };
};

const LINK_RE = /(\[([^\]]+)\]\(([^)]+)\))/;
const TOKEN_RE = /(`|\*\*|\[[^\]]+\]\([^)]+\)|\*|~~|__LATEX_TOKEN_\d+__)/g;

function renderInline(text: string, latex: string[] = []): React.ReactNode {
  if (!text) return null;
  const parts = text.split(TOKEN_RE);
  const nodes: React.ReactNode[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;
    // Handle tokens that may be embedded within other characters (e.g., quotes around a LaTeX token)
    if (part.includes("__LATEX_TOKEN_")) {
      const tokenRegex = /__LATEX_TOKEN_(\d+)__/g;
      let lastIdx = 0;
      let match;
      while ((match = tokenRegex.exec(part)) !== null) {
        // Text before the token
        if (match.index > lastIdx) {
          nodes.push(<span key={`${i}-pre-${lastIdx}`}>{part.slice(lastIdx, match.index)}</span>);
        }
        const idx = parseInt(match[1], 10);
        nodes.push(<span key={`${i}-lat${idx}`} dangerouslySetInnerHTML={{ __html: latex[idx] }} />);
        lastIdx = tokenRegex.lastIndex;
      }
      // Remaining text after last token
      if (lastIdx < part.length) {
        nodes.push(<span key={`${i}-post`}>{part.slice(lastIdx)}</span>);
      }
      continue;
    }
    // LaTeX token (standalone)
    if (part.startsWith("__LATEX_TOKEN_")) {
      const match = part.match(/__LATEX_TOKEN_(\d+)__/);
      if (match) {
        const idx = parseInt(match[1], 10);
        nodes.push(<span key={i} dangerouslySetInnerHTML={{ __html: latex[idx] }} />);
        continue;
      }
    }
    // Bold **...**
    if (part === "**" && i + 2 < parts.length && parts[i + 2] === "**") {
      const inner = parts[i + 1];
      nodes.push(<strong key={i}>{renderInline(inner, latex)}</strong>);
      i += 2;
      continue;
    }
    // Italic *...*
    if (part === "*" && i + 2 < parts.length && parts[i + 2] === "*") {
      const inner = parts[i + 1];
      nodes.push(<em key={i}>{renderInline(inner, latex)}</em>);
      i += 2;
      continue;
    }
    // Strikethrough ~~...~~
    if (part === "~~" && i + 2 < parts.length && parts[i + 2] === "~~") {
      const inner = parts[i + 1];
      nodes.push(<span key={i} className="line-through">{renderInline(inner, latex)}</span>);
      i += 2;
      continue;
    }
    // Inline code `...`
    if (part === "`" && i + 2 < parts.length && parts[i + 2] === "`") {
      const inner = parts[i + 1];
      nodes.push(<code key={i} className="rounded bg-slate-800 px-1 py-0.5 text-xs text-sky-200 font-mono">{renderInline(inner, latex)}</code>);
      i += 2;
      continue;
    }
    // Link detection
    const link = part.match(LINK_RE);
    if (link) {
      nodes.push(<a key={i} href={link[3]} className="text-sky-300 underline underline-offset-2 hover:text-sky-200" target="_blank" rel="noreferrer">{renderInline(link[2], latex)}</a>);
      continue;
    }
    // Plain text
    nodes.push(<span key={i}>{part}</span>);
  }
  return nodes;
}

/* ─── Sortable activity item ─── */

function SortableActivityItem({
  activity,
  isSelected,
  onSelect,
  onRemove,
}: {
  activity: ActivityDraft;
  isSelected: boolean;
  onSelect: () => void;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: activity.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-lg border p-2 ${
        isSelected ? "border-primary/60 bg-primary/10" : "border-border/35 bg-background/45"
      } ${isDragging ? "shadow-lg ring-1 ring-primary/30" : ""}`}
    >
      <div className="flex items-start gap-1">
        {/* Drag handle */}
        <button
          {...attributes}
          {...listeners}
          className="mt-0.5 shrink-0 cursor-grab touch-none rounded p-1 text-muted-foreground/40 hover:text-muted-foreground active:cursor-grabbing"
          tabIndex={-1}
          aria-label="Arrastrar para reordenar"
        >
          <GripVertical className="h-4 w-4" />
        </button>
        {/* Content */}
        <button className="flex-1 text-left min-w-0" onClick={onSelect}>
          <p className="text-sm font-medium text-foreground truncate">{activity.title || "Actividad"}</p>
          <p className="text-xs text-muted-foreground">{activityTypeLabel[activity.type] || activity.type}</p>
        </button>
      </div>
      <Button
        size="sm"
        variant="ghost"
        className="mt-1 h-7 px-2 text-destructive"
        onClick={onRemove}
      >
        <Trash2 className="mr-1 h-3.5 w-3.5" /> Borrar
      </Button>
    </div>
  );
}

/* ─── Props ─── */

interface ClassEditorProps {
  course: CourseDraft;
  classId: string;
  onUpdateCourse: (updater: (course: CourseDraft) => CourseDraft) => void;
  onSave: () => Promise<void>;
  onClose: () => void;
}

export function ClassEditor({ course, classId, onUpdateCourse, onSave, onClose }: ClassEditorProps) {
  const [selectedActivityID, setSelectedActivityID] = useState("");
  const [addActivityType, setAddActivityType] = useState("");
  const [saveStatus, setSaveStatus] = useState<null | "saving" | "saved" | "error">(null);
  const [missingFields, setMissingFields] = useState<Set<string>>(new Set());
  const titleRef = useRef<HTMLInputElement>(null);

  const editingClass = useMemo(
    () => course.classes.find((c) => c.id === classId) || null,
    [course.classes, classId],
  );

  const editingActivity = useMemo(
    () => editingClass?.activities.find((a) => a.id === selectedActivityID) || null,
    [editingClass, selectedActivityID],
  );

  const updateClass = (patch: Partial<ClassDraft>) => {
    onUpdateCourse((prev) => ({
      ...prev,
      classes: prev.classes.map((c) => (c.id === classId ? { ...c, ...patch } : c)),
    }));
  };

  const updateActivity = (patch: Partial<ActivityDraft>) => {
    if (!editingClass) return;
    onUpdateCourse((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === classId
          ? { ...c, activities: c.activities.map((a) => (a.id === selectedActivityID ? { ...a, ...patch } : a)) }
          : c,
      ),
    }));
  };

  const addActivity = (type: string) => {
    if (!editingClass) return;
    const activity = emptyActivity(type);
    onUpdateCourse((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === classId ? { ...c, activities: [...c.activities, activity] } : c,
      ),
    }));
    setSelectedActivityID(activity.id);
  };

  const removeActivity = (activityId: string) => {
    if (!editingClass) return;
    onUpdateCourse((prev) => ({
      ...prev,
      classes: prev.classes.map((c) =>
        c.id === classId
          ? { ...c, activities: c.activities.filter((a) => a.id !== activityId) }
          : c,
      ),
    }));
    if (selectedActivityID === activityId) setSelectedActivityID("");
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !editingClass) return;
    const oldIndex = editingClass.activities.findIndex((a) => a.id === active.id);
    const newIndex = editingClass.activities.findIndex((a) => a.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    updateClass({ activities: arrayMove(editingClass.activities, oldIndex, newIndex) });
  };

  const readingPreview = useMemo(
    () => parseMarkdownPreviewBlocks(editingActivity?.readingContent),
    [editingActivity?.readingContent],
  );

  if (!editingClass) {
    return (
      <div className="rounded-2xl border border-border/30 bg-background/35 p-6">
        <p className="text-sm text-muted-foreground">Clase no encontrada.</p>
        <Button variant="outline" className="mt-4" onClick={onClose}>
          <ArrowLeft className="mr-2 h-4 w-4" /> Volver al curso
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-[calc(100vh-200px)]">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0 mb-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">Editando clase: {editingClass.title || "Sin titulo"}</h2>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={async () => {
              const missing = new Set<string>();
              if (!editingClass.title.trim()) { missing.add("title"); titleRef.current?.focus(); }
              if (editingClass.activities.length === 0) missing.add("activities");
              setMissingFields(missing);
              if (missing.size > 0) return;

              setSaveStatus("saving");
              try { await onSave(); setSaveStatus("saved"); } catch { setSaveStatus("error"); }
              setTimeout(() => setSaveStatus(null), 2000);
            }}
            disabled={saveStatus === "saving"}
            variant={saveStatus === "error" ? "destructive" : saveStatus === "saved" ? "default" : "default"}
            className={`gap-2 ${saveStatus === "saved" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""}`}
          >
            {saveStatus === "saving" ? (
              <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Guardando...</span>
            ) : saveStatus === "saved" ? (
              <span className="inline-flex items-center gap-2"><Check className="h-4 w-4" /> Guardada</span>
            ) : saveStatus === "error" ? (
              <span className="inline-flex items-center gap-2"><AlertTriangle className="h-4 w-4" /> Error</span>
            ) : (
              <span className="inline-flex items-center gap-2"><Save className="h-4 w-4" /> Guardar clase</span>
            )}
          </Button>
          <Button variant="outline" onClick={onClose}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Volver al curso
          </Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_2fr] flex-1 min-h-0">
        {/* Left: metadata + activity list */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-border/30 bg-background/35 p-4">
            <h3 className="mb-3 text-sm font-semibold text-foreground">Detalle de clase</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground">Titulo <span className="text-destructive">*</span></label>
                <input
                  ref={titleRef}
                  className={`mt-1 w-full rounded-xl border bg-background/70 px-3 py-2 text-sm ${missingFields.has("title") ? "border-destructive ring-1 ring-destructive/50" : "border-border/35"}`}
                  value={editingClass.title}
                  onChange={(e) => { updateClass({ title: e.target.value }); if (e.target.value.trim()) setMissingFields((prev) => { const next = new Set(prev); next.delete("title"); return next; }); }}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground">Resumen</label>
                <textarea
                  className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                  value={editingClass.summary}
                  onChange={(e) => updateClass({ summary: e.target.value })}
                />
              </div>
            </div>

            <div className="mt-4 border-t border-border/30 pt-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold text-muted-foreground">Actividades</p>
                <StyledSelect
                  size="sm"
                  className="ml-2 w-auto min-w-[150px]"
                  value={addActivityType}
                  onChange={(e) => {
                    if (e.target.value) {
                      addActivity(e.target.value);
                      setAddActivityType("");
                    }
                  }}
                  placeholder="Agregar actividad..."
                >
                  <option value="" disabled>Agregar actividad...</option>
                  {allowedTypesByTier(course.tier).map((type) => (
                    <option key={type} value={type}>{activityTypeLabel[type]}</option>
                  ))}
                </StyledSelect>
              </div>
              <div className="space-y-2">
                {editingClass.activities.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No hay actividades. Agrega una usando el selector de arriba.</p>
                ) : (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                  >
                    <SortableContext
                      items={editingClass.activities.map((a) => a.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      <div className="space-y-2">
                        {editingClass.activities.map((activity) => (
                          <SortableActivityItem
                            key={activity.id}
                            activity={activity}
                            isSelected={selectedActivityID === activity.id}
                            onSelect={() => setSelectedActivityID(activity.id)}
                            onRemove={() => removeActivity(activity.id)}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right: activity detail */}
        <div className="rounded-2xl border border-border/30 bg-background/35 p-4 flex flex-col min-h-0">
          <h3 className="mb-3 text-sm font-semibold text-foreground shrink-0">Detalle de actividad</h3>
          {editingActivity ? (
            <ScrollArea className="flex-1 min-h-0 pr-2">
              <div className="space-y-4 pb-10">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-muted-foreground">Titulo</label>
                    <input className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.title} onChange={(e) => updateActivity({ title: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-muted-foreground">Tiempo estimado (minutos)</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                      value={editingActivity.estimatedMinutes ?? ""}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === "") { updateActivity({ estimatedMinutes: 0 }); return; }
                        const v = parseInt(raw, 10);
                        if (!isNaN(v)) updateActivity({ estimatedMinutes: v });
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-muted-foreground">Tipo</label>
                  <StyledSelect className="mt-1" value={editingActivity.type} onChange={(e) => updateActivity({ type: e.target.value })}>
                    {allowedTypesByTier(course.tier).map((type) => <option key={type} value={type}>{activityTypeLabel[type]}</option>)}
                  </StyledSelect>
                </div>

                {/* Reading / short_answer / fill_blank */}
                {(editingActivity.type === "reading" || editingActivity.type === "short_answer" || editingActivity.type === "fill_blank") && (
                  <>
                    {editingActivity.type === "reading" && (
                      <div className="space-y-3">
                        <p className="text-xs text-muted-foreground">En lectura base solo se maneja contenido Markdown: fuente .md y vista previa.</p>
                        <div className="grid gap-3 xl:grid-cols-2">
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground">Fuente .md</label>
                            <div className="mt-1 overflow-hidden rounded-xl border border-border/35">
                              <Editor height="280px" language="markdown" value={editingActivity.readingContent} onChange={(v) => updateActivity({ readingContent: v || "" })} theme="vs-dark" options={{ minimap: { enabled: false }, lineNumbers: "on", automaticLayout: true, scrollBeyondLastLine: false, wordWrap: "on", fontSize: 14, tabSize: 2, fontFamily: "Cascadia Code, Fira Code, Consolas, 'Courier New', monospace", padding: { top: 10, bottom: 10 } }} />
                            </div>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground">Previsualizacion</label>
                            <div className="mt-1 min-h-[280px] rounded-xl border border-border/35 bg-slate-950/70 p-4">
                              {readingPreview.blocks.length > 0 ? (
                                <div className="space-y-4">
                                  {readingPreview.blocks.map((block, idx) => {
                                    if (block.type === "h1") return <h1 key={idx} className="text-2xl font-bold text-slate-50">{renderInline(block.text || "", readingPreview.latex)}</h1>;
                                    if (block.type === "h2") return <h2 key={idx} className="text-xl font-semibold text-slate-100">{renderInline(block.text || "", readingPreview.latex)}</h2>;
                                    if (block.type === "h3") return <h3 key={idx} className="text-base font-semibold text-slate-100">{renderInline(block.text || "", readingPreview.latex)}</h3>;
                                    if (block.type === "blockquote") return <blockquote key={idx} className="border-l-2 border-slate-500 pl-3 italic text-slate-300">{renderInline(block.text || "", readingPreview.latex)}</blockquote>;
                                    if (block.type === "hr") return <hr key={idx} className="border-slate-700" />;
                                    if (block.type === "ul") return <ul key={idx} className="list-disc space-y-1 pl-5 text-slate-200">{(block.items || []).map((item, i) => <li key={i}>{renderInline(item, readingPreview.latex)}</li>)}</ul>;
                                    if (block.type === "ol") return <ol key={idx} className="list-decimal space-y-1 pl-5 text-slate-200">{(block.items || []).map((item, i) => <li key={i}>{renderInline(item, readingPreview.latex)}</li>)}</ol>;
                                    if (block.type === "table" && block.header && block.rows) return (
                                      <div key={idx} className="overflow-x-auto my-2">
                                        <table className="w-full text-xs border-collapse">
                                          <thead>
                                            <tr className="border-b border-slate-600">
                                              {block.header.map((h, hi) => (
                                                <th key={hi} className="px-2 py-1.5 text-left font-medium text-slate-100">{renderInline(h, readingPreview.latex)}</th>
                                              ))}
                                            </tr>
                                          </thead>
                                          <tbody>
                                            {block.rows.map((row, ri) => (
                                              <tr key={ri} className="border-b border-slate-700/50">
                                                {row.map((c, ci) => (
                                                  <td key={ci} className="px-2 py-1.5 text-slate-300">{renderInline(c, readingPreview.latex)}</td>
                                                ))}
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    );
                                    if (block.type === "code") { const codeText = block.text || ""; const codeLang = block.lang; let codeHtml = ""; try { codeHtml = codeLang ? hljs.highlight(codeText, { language: codeLang }).value : hljs.highlightAuto(codeText).value; } catch { codeHtml = hljs.highlightAuto(codeText).value; } return <pre key={idx} className="overflow-x-auto rounded-lg border border-slate-700 bg-slate-900 p-3 font-mono text-xs"><code className="hljs" dangerouslySetInnerHTML={{ __html: codeHtml }} /></pre>; }
                                    return <p key={idx} className="my-4 leading-relaxed text-slate-200">{renderInline(block.text || "", readingPreview.latex)}</p>;
                                  })}
                                </div>
                              ) : <p className="text-xs text-slate-400">Escribe contenido .md para ver la previsualizacion.</p>}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                    {(editingActivity.type === "short_answer" || editingActivity.type === "fill_blank") && (
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground">Enunciado</label>
                        <textarea className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.prompt} onChange={(e) => updateActivity({ prompt: e.target.value })} />
                      </div>
                    )}
                    {editingActivity.type === "fill_blank" && (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">Respuesta correcta</label>
                          <input className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.blankAnswer} onChange={(e) => updateActivity({ blankAnswer: e.target.value })} />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">Explicacion <span className="font-normal text-muted-foreground/60">(opcional, se muestra al responder)</span></label>
                          <textarea className="mt-1 min-h-16 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.explicitExplanation} onChange={(e) => updateActivity({ explicitExplanation: e.target.value })} placeholder="Explica por que..." />
                        </div>
                      </>
                    )}
                    {editingActivity.type === "short_answer" && (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">Respuesta esperada</label>
                          <input className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.shortAnswer} onChange={(e) => updateActivity({ shortAnswer: e.target.value })} />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">Explicacion <span className="font-normal text-muted-foreground/60">(opcional, se muestra al responder)</span></label>
                          <textarea className="mt-1 min-h-16 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.explicitExplanation} onChange={(e) => updateActivity({ explicitExplanation: e.target.value })} placeholder="Explica por que..." />
                        </div>
                      </>
                    )}
                  </>
                )}

                {/* MCQ */}
                {editingActivity.type === "mcq" && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-muted-foreground">Pregunta</label>
                      <textarea className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.prompt} onChange={(e) => updateActivity({ prompt: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground">Opciones (marca las correctas)</p>
                      {editingActivity.options.map((option, idx) => {
                        const sel = editingActivity.correctIndexes.includes(idx);
                        const explanations = editingActivity.optionExplanations || [];
                        return (
                          <div key={`opt-${idx}`} className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-2 transition ${sel ? "border-emerald-500 bg-emerald-500/20 text-emerald-400" : "border-border/35 bg-background/60 text-muted-foreground hover:border-primary/40"}`}
                                onClick={() => {
                                  const next = sel
                                    ? editingActivity.correctIndexes.filter((ci) => ci !== idx)
                                    : [...editingActivity.correctIndexes, idx].sort((a, b) => a - b);
                                  updateActivity({ correctIndexes: next, correctIndex: next[0] ?? 0 });
                                }}
                                title={sel ? "Marcar como incorrecta" : "Marcar como correcta"}
                              >
                                <Check className={`h-4 w-4 ${sel ? "" : "opacity-0"}`} />
                              </button>
                              <input className="flex-1 rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={option} onChange={(e) => { const next = [...editingActivity.options]; next[idx] = e.target.value; updateActivity({ options: next }); }} placeholder={`Opcion ${idx + 1}`} />
                              <Button variant="outline" size="sm" className="text-destructive hover:bg-destructive/10 shrink-0" onClick={() => { const nextOpts = editingActivity.options.filter((_, oi) => oi !== idx); const nextIdx = editingActivity.correctIndexes.filter((ci) => ci !== idx).map((ci) => (ci > idx ? ci - 1 : ci)); const nextExpl = explanations.filter((_, oi) => oi !== idx); updateActivity({ options: nextOpts, correctIndexes: nextIdx, correctIndex: nextIdx[0] ?? 0, optionExplanations: nextExpl }); }}>Quitar</Button>
                            </div>
                            <textarea
                              className="ml-11 w-[calc(100%-2.75rem)] rounded-lg border border-border/25 bg-background/50 px-3 py-1.5 text-xs text-muted-foreground placeholder:text-muted-foreground/50"
                              value={explanations[idx] || ""}
                              onChange={(e) => {
                                const next = [...explanations];
                                next[idx] = e.target.value;
                                updateActivity({ optionExplanations: next });
                              }}
                              placeholder={`Explicacion para esta opcion (opcional)`}
                              rows={2}
                            />
                          </div>
                        );
                      })}
                      <Button variant="outline" size="sm" onClick={() => updateActivity({ options: [...editingActivity.options, ""] })}><Plus className="mr-1 h-3.5 w-3.5" /> Añadir opcion</Button>
                    </div>
                  </>
                )}

                {/* True/False */}
                {editingActivity.type === "true_false" && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-muted-foreground">Enunciado</label>
                      <textarea className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.prompt} onChange={(e) => updateActivity({ prompt: e.target.value })} />
                    </div>
                    <div className="flex gap-2">
                      <Button variant={editingActivity.trueFalseAnswer ? "default" : "outline"} size="sm" onClick={() => updateActivity({ trueFalseAnswer: true })}>Verdadero</Button>
                      <Button variant={!editingActivity.trueFalseAnswer ? "default" : "outline"} size="sm" onClick={() => updateActivity({ trueFalseAnswer: false })}>Falso</Button>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-muted-foreground">Explicacion <span className="font-normal text-muted-foreground/60">(opcional, se muestra al responder)</span></label>
                      <textarea className="mt-1 min-h-16 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.explicitExplanation} onChange={(e) => updateActivity({ explicitExplanation: e.target.value })} placeholder="Explica por que esta respuesta es correcta..." />
                    </div>
                  </>
                )}

                {/* Output prediction */}
                {editingActivity.type === "output_prediction" && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-muted-foreground">
                        Enunciado <span className="font-normal text-muted-foreground/60">(opcional)</span>
                      </label>
                      <textarea
                        className="mt-1 min-h-16 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                        placeholder="Ej: Analiza el siguiente fragmento y predice qué imprime en pantalla."
                        value={editingActivity.prompt}
                        onChange={(e) => updateActivity({ prompt: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-muted-foreground">Codigo</label>
                      <Editor height="280px" language={monacoLang(editingActivity.language)} value={editingActivity.predictionCode} onChange={(v) => updateActivity({ predictionCode: v || "" })} theme="vs-dark" options={{ minimap: { enabled: false }, lineNumbers: "on", automaticLayout: true, scrollBeyondLastLine: false, wordWrap: "on", fontSize: 14, tabSize: 2, fontFamily: "Cascadia Code, Fira Code, Consolas, 'Courier New', monospace", padding: { top: 10, bottom: 10 } }} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-muted-foreground">Salida esperada</label>
                      <textarea className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm font-mono" value={editingActivity.predictionOutput} onChange={(e) => updateActivity({ predictionOutput: e.target.value })} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-muted-foreground">Explicacion <span className="font-normal text-muted-foreground/60">(opcional, se muestra al responder)</span></label>
                      <textarea className="mt-1 min-h-16 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.explicitExplanation} onChange={(e) => updateActivity({ explicitExplanation: e.target.value })} placeholder="Explica por que esta es la respuesta correcta..." />
                    </div>
                  </>
                )}

                {/* Matching */}
                {editingActivity.type === "matching" && (
                  <>
                    <div className="space-y-2">
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground">Enunciado (opcional)</label>
                        <textarea
                          className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                          placeholder="Enunciado del ejercicio"
                          value={editingActivity.prompt ?? ""}
                          onChange={(e) => updateActivity({ prompt: e.target.value })}
                        />
                      </div>
                      {editingActivity.matchingPairs.map((pair, idx) => (
                        <div key={pair.id} className="grid grid-cols-2 gap-2">
                          <input className="rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" placeholder={`Izquierda ${idx + 1}`} value={pair.left} onChange={(e) => { const next = editingActivity.matchingPairs.map((p) => (p.id === pair.id ? { ...p, left: e.target.value } : p)); updateActivity({ matchingPairs: next }); }} />
                          <input className="rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" placeholder={`Derecha ${idx + 1}`} value={pair.right} onChange={(e) => { const next = editingActivity.matchingPairs.map((p) => (p.id === pair.id ? { ...p, right: e.target.value } : p)); updateActivity({ matchingPairs: next }); }} />
                        </div>
                      ))}
                    </div>
                    <Button variant="outline" size="sm" onClick={() => updateActivity({ matchingPairs: [...editingActivity.matchingPairs, { id: `pair-${nowID()}`, left: "", right: "" }] })}>
                      <Plus className="mr-1 h-3.5 w-3.5" /> Par
                    </Button>
                  </>
                )}

                {/* Code / Lab */}
                {(editingActivity.type === "code" || editingActivity.type === "lab") && (
                  <>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground">Lenguaje</label>
                        <Select
                          value={editingActivity.language}
                          onValueChange={(val) => updateActivity({ language: val as CodeLanguage })}
                        >
                          <SelectTrigger className="w-full bg-background/70 border-border/35 rounded-xl mt-1">
                            <SelectValue placeholder="Lenguaje..." />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="python">Python</SelectItem>
                            <SelectItem value="c">C</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground">Salida esperada (opcional)</label>
                        <textarea className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm font-mono" value={editingActivity.expectedOutput} onChange={(e) => updateActivity({ expectedOutput: e.target.value })} placeholder="Salida esperada del programa..." />
                      </div>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground mb-1">Perfil de runtime</label>
                        <Select
                          value={editingActivity.runtimeProfile}
                          onValueChange={(val) => {
                            const rp = val as RuntimeProfile;
                            const f = profileFlagsByRuntime[rp];
                            updateActivity({ runtimeProfile: rp, requiresPosix: f.requiresPosix, requiresLibraries: f.requiresLibraries });
                          }}
                        >
                          <SelectTrigger className="w-full bg-background/70 border-border/35 rounded-xl">
                            <SelectValue placeholder="Seleccionar perfil..." />
                          </SelectTrigger>
                          <SelectContent>
                            {Object.entries(runtimeProfileLabel).map(([val, lbl]) => (
                              <SelectItem key={val} value={val}>{lbl}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground mb-1">Librerías (Enter para añadir)</label>
                        <div className="flex flex-wrap gap-2 items-center rounded-xl border border-border/35 bg-background/70 p-1.5 focus-within:ring-1 focus-within:ring-ring">
                          {(editingActivity.libraries || []).map((lib, i) => (
                            <Badge key={i} variant="secondary" className="gap-1 px-1.5 py-0.5 text-xs h-6">
                              {lib}
                              <button
                                type="button"
                                className="rounded-full hover:bg-muted/50 p-0.5 outline-none"
                                onClick={() => {
                                  updateActivity({
                                    libraries: (editingActivity.libraries || []).filter((_, idx) => idx !== i)
                                  });
                                }}
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </Badge>
                          ))}
                          <input
                            className="flex-1 bg-transparent px-2 py-0.5 text-sm outline-none placeholder:text-muted-foreground/60 min-w-[120px]"
                            placeholder="Ej. curl, openssl..."
                            onKeyDown={(e) => {
                              if (e.key === "Enter" && e.currentTarget.value.trim() !== "") {
                                e.preventDefault();
                                const val = e.currentTarget.value.trim();
                                if (!(editingActivity.libraries || []).includes(val)) {
                                  updateActivity({ libraries: [...(editingActivity.libraries || []), val] });
                                }
                                e.currentTarget.value = "";
                              }
                            }}
                          />
                        </div>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-muted-foreground">Enunciado</label>
                      <textarea className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.prompt} onChange={(e) => updateActivity({ prompt: e.target.value })} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-muted-foreground">Codigo inicial</label>
                      <div className="mt-1 overflow-hidden rounded-xl border border-border/35">
                        <Editor height="320px" language={monacoLang(editingActivity.language)} value={editingActivity.starterCode} onChange={(v) => updateActivity({ starterCode: v || "" })} theme="vs-dark" options={{ minimap: { enabled: false }, lineNumbers: "on", automaticLayout: true, scrollBeyondLastLine: false, tabSize: 2, wordWrap: "off", fontSize: 15, fontFamily: "Cascadia Code, Fira Code, Consolas, 'Courier New', monospace", fontLigatures: true, padding: { top: 12, bottom: 12 } }} />
                      </div>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center justify-between">
                        <label className="text-xs font-semibold text-muted-foreground">Pruebas automaticas</label>
                        <Button variant="outline" size="sm" onClick={() => updateActivity({ testCases: [...editingActivity.testCases, { id: `case-${nowID()}`, input: "", expectedOutput: "", hidden: false }] })}><Plus className="mr-1 h-3.5 w-3.5" /> Prueba</Button>
                      </div>
                      <div className="space-y-2">
                        {editingActivity.testCases.map((tc) => (
                          <div key={tc.id} className="rounded-xl border border-border/35 bg-background/60 p-3">
                            <div className="grid gap-2 md:grid-cols-2">
                              <textarea className="min-h-16 rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-xs font-mono" placeholder="stdin / input" value={tc.input} onChange={(e) => { const next = editingActivity.testCases.map((t) => (t.id === tc.id ? { ...t, input: e.target.value } : t)); updateActivity({ testCases: next }); }} />
                              <textarea className="min-h-16 rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-xs font-mono" placeholder="stdout esperado" value={tc.expectedOutput} onChange={(e) => { const next = editingActivity.testCases.map((t) => (t.id === tc.id ? { ...t, expectedOutput: e.target.value } : t)); updateActivity({ testCases: next }); }} />
                            </div>
                            <div className="mt-2 flex items-center justify-between">
                              <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                                <input type="checkbox" checked={tc.hidden} onChange={(e) => { const next = editingActivity.testCases.map((t) => (t.id === tc.id ? { ...t, hidden: e.target.checked } : t)); updateActivity({ testCases: next }); }} />
                                Oculta para el estudiante
                              </label>
                              <Button variant="ghost" size="sm" className="h-7 px-2 text-destructive" onClick={() => updateActivity({ testCases: editingActivity.testCases.filter((t) => t.id !== tc.id) })}><Trash2 className="h-3.5 w-3.5" /></Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {/* Exam */}
                {editingActivity.type === "exam" && (
                  <>
                    <div>
                      <label className="block text-xs font-semibold text-muted-foreground">Modo de examen</label>
                      <select
                        className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                        value={editingActivity.examMode || "mcq"}
                        onChange={(e) => updateActivity({ examMode: e.target.value as "mcq" | "code" })}
                      >
                        <option value="mcq">Opción múltiple (formulario)</option>
                        <option value="code">Código (con editor)</option>
                      </select>
                    </div>

                    {(editingActivity.examMode || "mcq") === "mcq" && (
                      <>
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-semibold text-muted-foreground">Preguntas del examen</label>
                          <Button variant="outline" size="sm" onClick={() => updateActivity({
                            examQuestions: [...(editingActivity.examQuestions || []), { id: `eq-${nowID()}`, statement: "", options: ["", "", "", ""], correctIndex: 0 }]
                          })}><Plus className="mr-1 h-3.5 w-3.5" /> Pregunta</Button>
                        </div>
                        <div className="space-y-3">
                          {(editingActivity.examQuestions || []).map((q, qi) => (
                            <div key={q.id} className="rounded-xl border border-border/35 bg-background/60 p-3 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-muted-foreground">Pregunta {qi + 1}</span>
                                <Button variant="ghost" size="sm" className="h-6 px-1.5 text-destructive" onClick={() => {
                                  const next = (editingActivity.examQuestions || []).filter((x) => x.id !== q.id);
                                  updateActivity({ examQuestions: next.length > 0 ? next : undefined });
                                }}><Trash2 className="h-3 w-3" /></Button>
                              </div>
                              <textarea
                                className="w-full rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-xs"
                                placeholder="Enunciado de la pregunta"
                                value={q.statement}
                                onChange={(e) => {
                                  const next = (editingActivity.examQuestions || []).map((x) => x.id === q.id ? { ...x, statement: e.target.value } : x);
                                  updateActivity({ examQuestions: next });
                                }}
                                rows={2}
                              />
                              <div className="space-y-1">
                                {q.options.map((opt, oi) => (
                                  <div key={oi} className="flex items-center gap-2">
                                    <input
                                      type="radio"
                                      name={`eq-correct-${q.id}`}
                                      checked={q.correctIndex === oi}
                                      onChange={() => {
                                        const next = (editingActivity.examQuestions || []).map((x) => x.id === q.id ? { ...x, correctIndex: oi } : x);
                                        updateActivity({ examQuestions: next });
                                      }}
                                      className="shrink-0"
                                    />
                                    <input
                                      className="flex-1 rounded-lg border border-border/35 bg-background/70 px-2 py-1 text-xs"
                                      placeholder={`Opción ${String.fromCharCode(65 + oi)}`}
                                      value={opt}
                                      onChange={(e) => {
                                        const nextOpts = q.options.map((o, i) => i === oi ? e.target.value : o);
                                        const next = (editingActivity.examQuestions || []).map((x) => x.id === q.id ? { ...x, options: nextOpts } : x);
                                        updateActivity({ examQuestions: next });
                                      }}
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      </>
                    )}

                    {(editingActivity.examMode || "mcq") === "code" && (
                      <>
                        <div className="grid gap-3 md:grid-cols-2">
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground">Lenguaje</label>
                            <Select
                              value={editingActivity.language}
                              onValueChange={(val) => updateActivity({ language: val as CodeLanguage })}
                            >
                              <SelectTrigger className="w-full bg-background/70 border-border/35 rounded-xl mt-1">
                                <SelectValue placeholder="Lenguaje..." />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="python">Python</SelectItem>
                                <SelectItem value="c">C</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">Codigo inicial</label>
                          <div className="mt-1 overflow-hidden rounded-xl border border-border/35">
                            <Editor height="280px" language={monacoLang(editingActivity.language)} value={editingActivity.starterCode} onChange={(v) => updateActivity({ starterCode: v || "" })} theme="vs-dark" options={{ minimap: { enabled: false }, lineNumbers: "on", automaticLayout: true, scrollBeyondLastLine: false, tabSize: 2, wordWrap: "off", fontSize: 14, fontFamily: "Cascadia Code, Fira Code, Consolas, 'Courier New', monospace", padding: { top: 10, bottom: 10 } }} />
                          </div>
                        </div>
                        <div>
                          <div className="mb-2 flex items-center justify-between">
                            <label className="text-xs font-semibold text-muted-foreground">Pruebas automaticas</label>
                            <Button variant="outline" size="sm" onClick={() => updateActivity({ testCases: [...editingActivity.testCases, { id: `case-${nowID()}`, input: "", expectedOutput: "", hidden: false }] })}><Plus className="mr-1 h-3.5 w-3.5" /> Prueba</Button>
                          </div>
                          <div className="space-y-2">
                            {editingActivity.testCases.map((tc) => (
                              <div key={tc.id} className="rounded-xl border border-border/35 bg-background/60 p-3">
                                <div className="grid gap-2 md:grid-cols-2">
                                  <textarea className="min-h-16 rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-xs font-mono" placeholder="stdin / input" value={tc.input} onChange={(e) => { const next = editingActivity.testCases.map((t) => (t.id === tc.id ? { ...t, input: e.target.value } : t)); updateActivity({ testCases: next }); }} />
                                  <textarea className="min-h-16 rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-xs font-mono" placeholder="stdout esperado" value={tc.expectedOutput} onChange={(e) => { const next = editingActivity.testCases.map((t) => (t.id === tc.id ? { ...t, expectedOutput: e.target.value } : t)); updateActivity({ testCases: next }); }} />
                                </div>
                                <div className="mt-2 flex items-center justify-between">
                                  <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                                    <input type="checkbox" checked={tc.hidden} onChange={(e) => { const next = editingActivity.testCases.map((t) => (t.id === tc.id ? { ...t, hidden: e.target.checked } : t)); updateActivity({ testCases: next }); }} />
                                    Oculta para el estudiante
                                  </label>
                                  <Button variant="ghost" size="sm" className="h-7 px-2 text-destructive" onClick={() => updateActivity({ testCases: editingActivity.testCases.filter((t) => t.id !== tc.id) })}><Trash2 className="h-3.5 w-3.5" /></Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </>
                )}

                {/* Video */}
                {editingActivity.type === "video" && (
                  <>
                    <div className="rounded-xl border border-border/30 bg-background/45 p-3 text-xs text-muted-foreground">
                      {course.tier === "pro" ? "Los videos se cargan via Bunny. Ingresa el ID o URL." : "Los videos se recomiendan en cursos guiados."}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-muted-foreground">Bunny Video ID</label>
                      <input className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.bunnyVideoId} onChange={(e) => updateActivity({ bunnyVideoId: e.target.value })} />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-muted-foreground">URL del video</label>
                      <input className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm" value={editingActivity.videoUrl} onChange={(e) => updateActivity({ videoUrl: e.target.value })} />
                    </div>
                  </>
                )}
              </div>
            </ScrollArea>
          ) : (
            <p className="text-sm text-muted-foreground">Selecciona una actividad de la lista para editarla aqui.</p>
          )}
        </div>
      </div>
    </div>
  );
}
