import { useMemo, useState, useRef, useEffect } from "react";
import { KokoEditor } from "@/components/common/KokoEditor";
import hljs from "highlight.js";
import "highlight.js/styles/github-dark.css";
import katex from "katex";

import mermaid from "mermaid";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { playSound } from "@/lib/sound";
import { ExamRenderer } from "./ExamRenderer";
import { ProjectNotebook } from "./ProjectNotebook";
import { KokoWatermark } from "./KokoWatermark";
import { Play, Trash2, MessageSquare, ExternalLink, Maximize2, Minimize2, Loader2, Check } from "lucide-react";

type ActivityType = "exam" | "project" | "lab" | "reading" | "mcq" | "video" | "true_false" | "fill_blank" | "short_answer" | "output_prediction" | "matching" | "code" | "forum" | "process";

interface ContentActivity {
  id: string;
  title: string;
  type: ActivityType;
  statement: string;
  language?: string;
  runtimeProfile?: string;
  requiresPosix?: boolean;
  requiresLibraries?: boolean;
  starterCode?: string;
  testCases?: Array<{ input: string; expectedOutput: string }>;
  xpReward?: number;
  readingContent?: string;
  options?: string[];
  correctIndexes?: number[];
  optionExplanations?: string[];
}

type ActivityRendererProps = {
  activity: ContentActivity;
  completed: boolean;
  onComplete: (activityID: string, score: number) => void;
  onRunCode?: (params: {
    activityID: string;
    contentID?: string;
    language: string;
    runtimeProfile?: string;
    code: string;
    expectedOutput?: string;
    testCases?: Array<{ input: string; expectedOutput: string }>;
  }) => Promise<{
    score: number;
    feedback: string;
    testCases: Array<{ input: string; expected: string; actual: string; passed: boolean }>;
  }>;
  onAdvance?: () => void;
};

const codeTypes = new Set(["exam", "project", "lab", "code"]);

// ═══════════════════════════════════════════════
// LaTeX rendering with KaTeX
// Delimiters: $$$...$$$ for both block and inline.
// Block: $$$\n<expr>\n$$$ → centered display math
// Inline: $$$<expr>$$$ → inline math
// ═══════════════════════════════════════════════

function renderLatex(text: string): string {
  // Block: $$$\n...\n$$$ (display mode) — must come first
  text = text.replace(/\$\$\$([\s\S]+?)\$\$\$/g, (_match, expr: string) => {
    const isBlock = /\n/.test(expr);
    try {
      return katex.renderToString(expr.trim(), {
        displayMode: isBlock,
        throwOnError: false,
        output: "html",
      });
    } catch {
      return _match;
    }
  });
  return text;
}

function renderMarkdown(md: string | string[] | unknown): string {
  let raw = Array.isArray(md) ? (md as string[]).join("\n\n") : typeof md === "string" ? md : "";
  if (!raw) return "";

  const latexBlocks: string[] = [];
  raw = raw.replace(/\$\$\$([\s\S]+?)\$\$\$/g, (match, expr) => {
    const isBlock = /\n/.test(expr);
    try {
      const rendered = katex.renderToString(expr.trim(), {
        displayMode: isBlock,
        throwOnError: false,
        output: "html",
      });
      latexBlocks.push(rendered);
      return `__LATEX_TOKEN_${latexBlocks.length - 1}__`;
    } catch {
      latexBlocks.push(match);
      return `__LATEX_TOKEN_${latexBlocks.length - 1}__`;
    }
  });

  const lines = raw.replace(/\r/g, "").split("\n");
  const html: string[] = [];
  let i = 0;
  const formatInline = (text: string) =>
    text.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>")
        .replace(/`(.+?)`/g, "<code class=\"bg-muted px-1 rounded text-xs\">$1</code>")
        .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt: string, src: string) => {
          const safeSrc = src.replace(/"/g, "&quot;").replace(/</g, "&lt;");
          return `<img src="${safeSrc}" alt="${alt || ''}" class="rounded-lg my-2 max-w-full h-auto" loading="lazy" />`;
        })
        .replace(/__LATEX_TOKEN_(\\d+)__/g, (_, idx) => latexBlocks[Number(idx)] ?? `__LATEX_TOKEN_${idx}__`);

  while (i < lines.length) {
    const line = lines[i]; const trimmed = line.trim();
    if (!trimmed) { i++; continue; }
    if (trimmed.startsWith("```")) {
      const lang = trimmed.replace(/^```\s*/, "").trim() || undefined;
      const codeLines: string[] = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) { codeLines.push(lines[i]); i++; }
      const rawCode = codeLines.join("\n");
      let highlighted = "";
      try { highlighted = lang ? hljs.highlight(rawCode, { language: lang }).value : hljs.highlightAuto(rawCode).value; }
      catch { highlighted = hljs.highlightAuto(rawCode).value; }
      html.push(`<pre class="bg-muted/50 rounded-lg p-3 text-xs overflow-x-auto my-2"><code class="hljs">${highlighted}</code></pre>`);
      i++; continue;
    }
    if (/^#{1,4}\s+/.test(trimmed)) {
      const level = trimmed.match(/^(#{1,4})/)![1].length;
      const text = trimmed.replace(/^#{1,4}\s+/, "");
      const tag = `h${level + 1}`; // level 1 -> h2, 2 -> h3, 3 -> h4, 4 -> h5
      html.push(`<${tag} class="font-semibold text-foreground mt-4 mb-2">${formatInline(text)}</${tag}>`);
      i++; continue;
    }
    if (trimmed.startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) { quoteLines.push(lines[i].trim().replace(/^>\s?/, "")); i++; }
      html.push(`<blockquote class="border-l-2 border-primary/50 pl-4 italic text-muted-foreground my-2">${quoteLines.map(formatInline).join("<br />")}</blockquote>`);
      continue;
    }
    if (trimmed.startsWith("---")) { html.push('<hr class="my-4 border-border/40" />'); i++; continue; }
    if (/^\s*[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i].trim())) { items.push(lines[i].trim().replace(/^\s*[-*]\s+/, "")); i++; }
      html.push(`<ul class="list-disc pl-5 space-y-1 my-2">${items.map(item => `<li class="text-muted-foreground text-sm">${formatInline(item)}</li>`).join("")}</ul>`);
      continue;
    }
    if (/^!\[.*\]\(.+\)$/.test(trimmed)) {
      html.push(`<div class="my-3">${formatInline(trimmed)}</div>`);
      i++; continue;
    }
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const tableRows: string[][] = [];
      while (i < lines.length) {
        const t = lines[i].trim();
        if (!t) { i++; continue; } // skip blank lines between table paragraphs
        if (!t.startsWith("|") || !t.endsWith("|")) break;
        tableRows.push(t.split("|").slice(1, -1).map(c => c.trim())); i++;
      }
      if (tableRows.length >= 2) {
        const header = tableRows[0];
        const bodyRows = tableRows.filter((_, idx) => idx > 0 && !/^[-:|\s]+$/.test(tableRows[idx].join("")));
        html.push(`<div class="overflow-x-auto my-3"><table class="w-full text-xs text-muted-foreground border-collapse"><thead><tr class="border-b border-border/60">${header.map(h => `<th class="px-2 py-1.5 text-left font-medium text-foreground">${formatInline(h)}</th>`).join("")}</tr></thead><tbody>${bodyRows.map(row => `<tr class="border-b border-border/30">${row.map(c => `<td class="px-2 py-1.5">${formatInline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      }
      continue;
    }
    const paraLines: string[] = [trimmed]; i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|>|```|\s*[-*]\s|---|\|)/.test(lines[i].trim())) { paraLines.push(lines[i].trim()); i++; }
    html.push(`<p class="text-muted-foreground text-sm leading-relaxed my-4">${formatInline(paraLines.join(" "))}</p>`);
  }
  
  let finalHtml = html.join("\n");
  latexBlocks.forEach((block, idx) => {
    finalHtml = finalHtml.replaceAll(`__LATEX_TOKEN_${idx}__`, block);
  });
  return finalHtml;
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s]/g, "")
    .trim();
}

export function stripLeadingTitle(content: string, title?: string): string {
  if (!content) return "";
  let raw = content.trim();
  if (!title) return raw;

  const cleanTitle = normalizeText(title);
  if (!cleanTitle) return raw;

  const headingMatch = raw.match(/^#{1,4}\s+([^\n]+)(?:\n+|$)/);
  if (headingMatch) {
    const headingText = normalizeText(headingMatch[1]);
    if (
      headingText === cleanTitle ||
      cleanTitle.includes(headingText) ||
      headingText.includes(cleanTitle)
    ) {
      return raw.slice(headingMatch[0].length).trim();
    }
  }

  const boldMatch = raw.match(/^\*\*([^*]+)\*\*(?:\n+|$)/);
  if (boldMatch) {
    const boldText = normalizeText(boldMatch[1]);
    if (
      boldText === cleanTitle ||
      cleanTitle.includes(boldText) ||
      boldText.includes(cleanTitle)
    ) {
      return raw.slice(boldMatch[0].length).trim();
    }
  }

  const firstLine = raw.split("\n")[0].trim();
  if (firstLine) {
    const normFirst = normalizeText(firstLine);
    if (normFirst === cleanTitle || (normFirst.length > 5 && (cleanTitle.includes(normFirst) || normFirst.includes(cleanTitle)))) {
      return raw.slice(firstLine.length).trim();
    }
  }

  return raw;
}

export function getCleanStatement(statement?: string, title?: string): string {
  if (!statement) return "";
  if (!title) return statement;
  const normStmt = normalizeText(statement);
  const normTitle = normalizeText(title);
  if (normStmt === normTitle) return "";
  return stripLeadingTitle(statement, title);
}

const ActivityRenderer = ({ activity, completed, onComplete, onRunCode, onAdvance }: ActivityRendererProps) => {
  const activityMeta = useMemo(() => parseActivityMeta(activity.readingContent), [activity.readingContent]);
  const starter = activity.starterCode || (activityMeta?.starterCode as string) || "";
  const [codeDraft, setCodeDraft] = useState(starter || "// escribe tu solucion aqui\n");
  const [evaluatingCode, setEvaluatingCode] = useState(false);
  const [output, setOutput] = useState<Array<{ input: string; expected: string; actual: string; passed: boolean }>>([]);
  const [mcqChoice, setMcqChoice] = useState(-1);
  const [mcqAttempts, setMcqAttempts] = useState(0);
  const [mcqFeedback, setMcqFeedback] = useState<"correct" | "wrong" | null>(null);
  const [shortAnswer, setShortAnswer] = useState("");
  const [shortAnswerSubmitted, setShortAnswerSubmitted] = useState(false);
  const [runOutput, setRunOutput] = useState("");
  const [isAdvancing, setIsAdvancing] = useState(false);
  const advancingLockRef = useRef(false);

  useEffect(() => {
    setCodeDraft(starter || "// escribe tu solucion aqui\n");
    setOutput([]);
    setRunOutput("");
    setMcqChoice(-1);
    setMcqFeedback(null);
    setShortAnswer("");
    setShortAnswerSubmitted(false);
    setIsAdvancing(false);
    advancingLockRef.current = false;
  }, [activity.id, starter]);

  const editorContainerRef = useRef<HTMLDivElement>(null);
  const [editorHeight, setEditorHeight] = useState(400);
  const prevHeightRef = useRef(0);
  useEffect(() => {
    const el = editorContainerRef.current;
    if (!el) return;
    const updateHeight = () => {
      const h = el.getBoundingClientRect().height;
      if (h > 50 && Math.abs(h - prevHeightRef.current) > 5) { prevHeightRef.current = h; setEditorHeight(h); }
    };
    updateHeight();
    const obs = new ResizeObserver(updateHeight);
    obs.observe(el);
    return () => obs.disconnect();
  }, [activity.type]);

  const editorLanguage = useMemo(() => {
    const normalized = (activity.language || "text").toLowerCase();
    return normalized === "c++" ? "cpp" : normalized;
  }, [activity.language]);

  // Extract expectedOutput from readingContent metadata for preview-mode submissions
  const expectedOutput = (activityMeta?.expectedOutput as string) || "";

  const handleRunCode = async () => {
    if (!onRunCode) { setRunOutput("(ejecucion no disponible en esta vista)"); return; }
    setEvaluatingCode(true);
    setRunOutput("");
    setOutput([]);
    try {
      const result = await onRunCode({ activityID: activity.id, contentID: activity.id, language: activity.language || "text", runtimeProfile: activity.runtimeProfile, code: codeDraft, expectedOutput, testCases: activity.testCases });
      const tcs = result.testCases || [];
      setOutput(tcs);
      if (tcs.length === 0) {
        setRunOutput(result.feedback || "(ejecución completada)");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "fallo al ejecutar";
      setRunOutput("Error: " + msg.split("|redirect:")[0]);
    }
    finally { setEvaluatingCode(false); }
  };

  const handleMarkComplete = () => {
    if (advancingLockRef.current || isAdvancing) return;
    advancingLockRef.current = true;
    setIsAdvancing(true);
    playSound("success");
    onComplete(activity.id, 100);
    if (onAdvance) {
      setTimeout(() => {
        onAdvance();
      }, 350);
    }
  };

  const handleMCQSubmit = () => {
    if (mcqChoice < 0) return;
    if (activity.correctIndexes?.includes(mcqChoice)) {
      setMcqFeedback("correct"); playSound("success");
      setTimeout(() => onComplete(activity.id, 100), 600);
    } else {
      setMcqFeedback("wrong"); setMcqAttempts((n) => n + 1);
      setTimeout(() => { setMcqFeedback(null); setMcqChoice(-1); }, 4000);
    }
  };

  const handleCodeSubmit = async () => {
    if (!onRunCode) { onComplete(activity.id, 100); return; }
    setEvaluatingCode(true);
    setRunOutput("");
    try {
      const evaluated = await onRunCode({ activityID: activity.id, contentID: activity.id, language: activity.language || "text", runtimeProfile: activity.runtimeProfile, code: codeDraft, expectedOutput, testCases: activity.testCases });
      const tcs = evaluated.testCases || [];
      setOutput(tcs);
      if (tcs.length === 0) {
        setRunOutput(evaluated.feedback || "(ejecución completada)");
      }
      if (evaluated.score > 0) playSound("success");
      if (evaluated.score === 100) onComplete(activity.id, evaluated.score);
    } finally { setEvaluatingCode(false); }
  };

  // --- reading / video ---
  if (activity.type === "reading" || activity.type === "video") {
    const rawContent = activity.readingContent || activity.statement || "";
    const content = stripLeadingTitle(rawContent, activity.title);
    return (
      <div className="space-y-3">
        {content ? (
          <div className="text-sm text-muted-foreground leading-relaxed prose prose-sm max-w-none dark:prose-invert" dangerouslySetInnerHTML={{ __html: renderMarkdown(content) }} />
        ) : (
          <p className="text-sm text-muted-foreground py-4">El contenido de esta lectura estara disponible pronto.</p>
        )}
        {!completed && (
          <Button
            type="button"
            onClick={handleMarkComplete}
            disabled={isAdvancing}
            variant="outline"
            size="sm"
            className="gap-1.5 transition-all"
          >
            {isAdvancing ? (
              <>
                <Check className="h-4 w-4 text-emerald-500 animate-in fade-in" />
                <span className="text-emerald-600 font-medium">Completado</span>
              </>
            ) : (
              "Marcar como completado"
            )}
          </Button>
        )}
      </div>
    );
  }

  // --- true_false ---
  if (activity.type === "true_false") { return <TrueFalseActivity activity={activity} completed={completed} onComplete={(score) => onComplete(activity.id, score)} />; }

  // --- output_prediction ---
  if (activity.type === "output_prediction") { return <OutputPredictionActivity activity={activity} completed={completed} onComplete={(score) => onComplete(activity.id, score)} />; }

  // --- matching ---
  if (activity.type === "matching") { return <MatchingActivity activity={activity} completed={completed} onComplete={(score) => onComplete(activity.id, score)} />; }

  if (activity.type === "mcq") {
    const mcqCompleted = completed || mcqFeedback === "correct";
    const explanations = activity.optionExplanations || [];
    const showExplanations = mcqCompleted || mcqFeedback === "wrong";
    const mcqStatement = getCleanStatement(typeof activity.statement === "string" ? activity.statement : String(activity.statement || ""), activity.title);
    return (
      <div className="space-y-3">
        {mcqStatement && <p className="text-sm font-medium text-foreground" dangerouslySetInnerHTML={{ __html: renderLatex(mcqStatement) }} />}
        {mcqFeedback === "wrong" && <p className="text-sm text-red-500 font-medium">Incorrecto. Intenta de nuevo.</p>}
        <p className="text-xs text-muted-foreground">Selecciona la opcion correcta:</p>
        <div className="space-y-2">
          {(activity.options?.length ? activity.options : ["Opcion 1", "Opcion 2", "Opcion 3", "Opcion 4"]).map((opt, i) => {
            const expl = explanations[i] || "";
            const isCorrect = activity.correctIndexes?.includes(i);
            const isSelectedWrong = mcqFeedback === "wrong" && mcqChoice === i;
            const isRevealedCorrect = mcqCompleted && isCorrect;
            return (
              <div key={i} className="space-y-1">
                <button type="button" onClick={() => { if (!mcqCompleted && mcqFeedback !== "wrong") setMcqChoice(i); }} disabled={mcqCompleted}
                  className={`w-full rounded-lg border px-4 py-3 text-left text-sm transition ${isRevealedCorrect ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-600" : isSelectedWrong ? "border-red-500/60 bg-red-500/10 text-red-500" : mcqChoice === i ? "border-primary/60 bg-primary/10 text-foreground" : "border-border/40 bg-background/50 text-muted-foreground hover:border-border/70"}`}
                  dangerouslySetInnerHTML={{ __html: renderLatex(opt) }}
                />
                {(mcqCompleted || isSelectedWrong) && expl && (
                  <p className={`ml-1 text-xs leading-relaxed rounded-lg px-3 py-1.5 ${isRevealedCorrect ? "text-emerald-600 bg-emerald-500/5" : isSelectedWrong ? "text-red-500 bg-red-500/5" : "text-muted-foreground bg-muted/30"}`} dangerouslySetInnerHTML={{ __html: renderLatex(expl) }} />
                )}
              </div>
            );
          })}
        </div>
        {!mcqCompleted && mcqFeedback !== "wrong" && <Button type="button" onClick={handleMCQSubmit} disabled={mcqChoice < 0} size="sm">Confirmar respuesta</Button>}
      </div>
    );
  }

  // --- fill_blank ---
  if (activity.type === "fill_blank") { return <FillBlankActivity activity={activity} completed={completed} onComplete={(score) => onComplete(activity.id, score)} />; }

  // --- short_answer ---
  if (activity.type === "short_answer") { return <ShortAnswerActivity activity={activity} shortAnswer={shortAnswer} setShortAnswer={setShortAnswer} submitted={shortAnswerSubmitted} setSubmitted={setShortAnswerSubmitted} completed={completed} onComplete={(score) => onComplete(activity.id, score)} />; }

  // --- forum ---
  if (activity.type === "forum") { return <ForumActivity activity={activity} completed={completed} onComplete={(score) => onComplete(activity.id, score)} onAdvance={onAdvance} />; }

  // --- exam ---
  if (activity.type === "exam") {
    const extra = activity as Record<string, unknown>;
    const cleanStmt = getCleanStatement(activity.statement, activity.title);
    return (
      <ExamRenderer statement={cleanStmt} readingContent={stripLeadingTitle(activity.readingContent || "", activity.title)}
        title={activity.title}
        examMode={extra.examMode as "mcq" | "code" | undefined}
        examQuestions={extra.examQuestions as { id: string; statement: string; options: string[]; correctIndex: number }[] | undefined}
        testCases={activity.testCases} language={activity.language} starterCode={activity.starterCode}
        completed={completed} evaluatingCode={evaluatingCode} output={output}
        onComplete={(score) => onComplete(activity.id, score)} onCodeSubmit={() => handleCodeSubmit()}
        codeDraft={codeDraft} onCodeChange={(value) => setCodeDraft(value || "")} />
    );
  }

  // --- project ---
  if (activity.type === "project") {
    const cleanStmt = getCleanStatement(activity.statement, activity.title);
    return <ProjectNotebook statement={cleanStmt} readingContent={stripLeadingTitle(activity.readingContent || "", activity.title)}
      title={activity.title}
      language={activity.language} starterCode={activity.starterCode} completed={completed}
      onComplete={(score) => onComplete(activity.id, score)} />;
  }

  // --- process ---
  if (activity.type === "process") {
    return <ProcessExerciseUI activity={activity} codeDraft={codeDraft} setCodeDraft={setCodeDraft} editorLanguage={editorLanguage} evaluatingCode={evaluatingCode} output={output} runOutput={runOutput} editorContainerRef={editorContainerRef} editorHeight={editorHeight} completed={completed} onRunCode={handleRunCode} onCodeSubmit={handleCodeSubmit} onClear={() => { setRunOutput(""); setOutput([]); }} />;
  }

  // --- code / lab (default) ---
  return <CodeExerciseUI activity={activity} codeDraft={codeDraft} setCodeDraft={setCodeDraft} editorLanguage={editorLanguage} evaluatingCode={evaluatingCode} output={output} runOutput={runOutput} editorContainerRef={editorContainerRef} editorHeight={editorHeight} completed={completed} onRunCode={handleRunCode} onCodeSubmit={handleCodeSubmit} onClear={() => { setRunOutput(""); setOutput([]); }} />;
};

// ═══════════════════════════════════════════════
// Fullscreen Wrapper
// ═══════════════════════════════════════════════
function FullscreenWrapper({ isFullscreen, onToggle, children, title }: { isFullscreen: boolean, onToggle: () => void, children: React.ReactNode, title?: string }) {
  if (isFullscreen) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-background/95 backdrop-blur-sm p-4 md:p-8">
        <div className="flex justify-between items-center mb-4 shrink-0 max-w-7xl mx-auto w-full">
          <h2 className="text-lg font-semibold text-foreground">{title || "Modo Pantalla Grande"}</h2>
          <Button variant="outline" size="sm" onClick={onToggle} className="gap-2">
            <Minimize2 size={16} /> Salir
          </Button>
        </div>
        <div className="flex-1 min-h-0 w-full max-w-7xl mx-auto flex flex-col">
          {children}
        </div>
      </div>
    );
  }
  return (
    <div className="relative flex flex-col flex-1">
      <div className="absolute top-2 right-2 z-10">
        <Button variant="ghost" size="icon" onClick={onToggle} className="h-8 w-8 bg-background/50 backdrop-blur-sm hover:bg-background/80" title="Pantalla grande">
          <Maximize2 size={16} />
        </Button>
      </div>
      {children}
    </div>
  );
}

// ═══════════════════════════════════════════════
// Terminal Block
// ═══════════════════════════════════════════════
function TerminalBlock({ fileName, evaluatingCode, runOutput, output, completed, runCmd, onRunCode, onClear }: any) {
  const prompt = <span><span className="text-[#4e9a06]">koko@academy</span><span className="text-[#c0c0c0]">:</span><span className="text-[#4e9a06]/70">~</span><span className="text-[#c0c0c0]">$ </span></span>;
  return (
    <div className="shrink-0 rounded-md border border-[#111] bg-[#0c0c0c] overflow-hidden flex flex-col min-h-[120px]">
      <div className="flex items-center justify-between bg-[#141414] px-3 py-1.5 border-b border-[#1a1a1a]">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]"></span>
            <span className="w-2.5 h-2.5 rounded-full bg-[#27ca40]"></span>
          </span>
          <span className="text-[11px] text-[#888] font-mono ml-2">{fileName} — terminal</span>
        </div>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => void onRunCode()} disabled={evaluatingCode}
            className="p-1 rounded text-[#4e9a06] hover:bg-[#1a1a1a] disabled:opacity-40 transition" title="Ejecutar">
            <Play size={14} />
          </button>
          <button type="button" onClick={onClear}
            className="p-1 rounded text-[#cc0000] hover:bg-[#1a1a1a] transition" title="Limpiar">
            <Trash2 size={14} />
          </button>
        </div>
      </div>
      <div className="p-3 font-mono text-xs flex-1 overflow-y-auto">
        {evaluatingCode ? (
          <div>{prompt}<span className="text-[#c0c0c0]">{runCmd}</span></div>
        ) : (runOutput || output?.length > 0) ? (
          <div>
            <div className="mb-1">{prompt}<span className="text-[#c0c0c0]">{runCmd}</span></div>
            {runOutput ? <pre className="whitespace-pre-wrap m-0 text-[#aaa]">{runOutput}</pre> : null}
            {output?.length > 0 ? <div className="space-y-1 mt-1">{output.map((item: any, index: number) => {
              const isOnlyExpected = (!item.input || !item.input.trim()) && item.expected;
              const isSynthetic = (!item.input || !item.input.trim()) && (!item.expected || !item.expected.trim());
              return (
              <div key={index} className="border-b border-[#1a1a1a] pb-1 last:border-0">
                {isSynthetic ? (
                  <span className="text-[#aaa]"><pre className="inline whitespace-pre-wrap">{item.actual || "(sin salida)"}</pre></span>
                ) : (
                  <>
                    <span className={item.passed ? "text-[#4e9a06]" : "text-[#cc0000]"}>{item.passed ? "✓" : "✗"} {isOnlyExpected && output.length === 1 ? "Evaluación de Salida" : `Caso ${index + 1}`}</span>
                    {!isOnlyExpected && <><br /><span className="text-[#555]">Entrada: <pre className="inline whitespace-pre-wrap">{item.input || "∅"}</pre></span></>}
                    <br />
                    <span className="text-[#555]">Esperado: <pre className="inline whitespace-pre-wrap">{item.expected || "∅"}</pre></span><br />
                    <span className="text-[#aaa]">Obtenido: <pre className="inline whitespace-pre-wrap">{item.actual || "(sin salida)"}</pre></span>
                  </>
                )}
              </div>
              );
            })}</div> : null}
            {completed && output?.every((item: any) => item.passed) && (
              <div className="mt-2 text-[#4e9a06] font-bold">¡Excelente! Tu respuesta es correcta.</div>
            )}
            <div className="mt-1">{prompt}<span className="text-[#4e9a06]/30 animate-pulse">▊</span></div>
          </div>
        ) : (
          <div>{prompt}<span className="text-[#4e9a06]/30 animate-pulse">▊</span></div>
        )}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════
// Process Tree Simulator — static analysis of C
// Handles: fork(), pipe(), wait(), signal/kill, exit, if/else branching
// ═══════════════════════════════════════════════

interface ProcessNode {
  id: string;
  pid: number;
  ppid: number;
  label: string;
  actions: string[];
  children: ProcessNode[];
  exited: boolean;
  waitTarget?: string;
}

function generateProcessMermaid(code: string): string {
  const stripped = code.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  const lines = stripped.split("\n").map(l => l.trim()).filter(Boolean);

  let nextPid = 1000;
  const allocPid = () => nextPid++;

  // Collect all pipe declarations
  const pipeDecls: string[] = [];
  const pipeRe = /int\s+(\w+)\s*\[\s*2\s*\]/g;
  let pm: RegExpExecArray | null;
  while ((pm = pipeRe.exec(stripped)) !== null) {
    pipeDecls.push(pm[1]);
  }

  // Find pipe() calls with their fd array name
  const pipeCalls: string[] = [];
  const pipeCallRe = /pipe\s*\(\s*(\w+)\s*\)/g;
  while ((pm = pipeCallRe.exec(stripped)) !== null) {
    pipeCalls.push(pm[1]);
  }

  // Count fork() calls and their context
  const forkPositions: number[] = [];
  lines.forEach((line, i) => {
    if (/\bfork\s*\(\s*\)/.test(line)) {
      forkPositions.push(i);
    }
  });

  // Build tree by simulating fork calls
  const root: ProcessNode = {
    id: "P0",
    pid: allocPid(),
    ppid: 0,
    label: "main()",
    actions: [],
    children: [],
    exited: false,
  };

  // Simple heuristic simulation: walk through code and fork
  function simulateProcess(node: ProcessNode, startLine: number, codeLines: string[], isChild: boolean, forkReturnValue: string) {
    let i = startLine;
    let depth = 0;
    let inIfBlock = false;
    let inElseBlock = false;
    let ifBranchFor: "parent" | "child" | null = null;
    let braceDepthAtIf = 0;

    while (i < codeLines.length) {
      const line = codeLines[i];

      // Track braces for scope
      const opens = (line.match(/{/g) || []).length;
      const closes = (line.match(/}/g) || []).length;

      // Detect pipe() call
      if (/\bpipe\s*\(/.test(line)) {
        const m = line.match(/pipe\s*\(\s*(\w+)\s*\)/);
        node.actions.push(`pipe(${m ? m[1] : "fd"})`);
      }

      // Detect wait()
      if (/\bwait\s*\(/.test(line) || /\bwaitpid\s*\(/.test(line)) {
        node.actions.push("wait()");
        node.waitTarget = "child";
      }

      // Detect signal / kill
      if (/\bsignal\s*\(/.test(line)) {
        const m = line.match(/signal\s*\(\s*(\w+)/);
        node.actions.push(`signal(${m ? m[1] : "SIG"})`);
      }
      if (/\bkill\s*\(/.test(line)) {
        const m = line.match(/kill\s*\(\s*([^,)]+)/);
        node.actions.push(`kill(${m ? m[1].trim() : "pid"})`);
      }

      // Detect exit
      if (/\bexit\s*\(/.test(line)) {
        const m = line.match(/exit\s*\(\s*(\d+)\s*\)/);
        node.actions.push(`exit(${m ? m[1] : "0"})`);
        node.exited = true;
      }

      // Detect printf / puts
      if (/\bprintf\s*\(/.test(line) || /\bputs\s*\(/.test(line)) {
        const m = line.match(/(?:printf|puts)\s*\(\s*"([^"]*?)"/);
        if (m) {
          const text = m[1].replace(/\\n/g, "").trim();
          if (text.length > 0 && text.length <= 30) {
            node.actions.push(`"${text}"`);
          }
        }
      }

      // Detect fork()
      if (/\bfork\s*\(\s*\)/.test(line)) {
        const childPid = allocPid();
        const childNode: ProcessNode = {
          id: `P${childPid - 1000}`,
          pid: childPid,
          ppid: node.pid,
          label: `Hijo`,
          actions: [],
          children: [],
          exited: false,
        };
        node.children.push(childNode);

        // Check if followed by if/else pattern for pid == 0 / pid > 0
        const nextLines = codeLines.slice(i + 1, i + 4).join(" ");
        const hasIfChild = /if\s*\(\s*\w*\s*==\s*0\s*\)/.test(nextLines) || /if\s*\(\s*\w*\s*<\s*0\s*\)/.test(nextLines);
        const hasIfParent = /if\s*\(\s*\w*\s*>\s*0\s*\)/.test(nextLines);

        if (hasIfChild || hasIfParent) {
          // Scan ahead for the if/else blocks and simulate each
          let j = i + 1;
          let ifStarted = false;
          let elseStarted = false;
          let ifLines: string[] = [];
          let elseLines: string[] = [];
          let braceCount = 0;

          while (j < codeLines.length) {
            const cl = codeLines[j];
            if (!ifStarted && /\bif\s*\(/.test(cl)) {
              ifStarted = true;
              braceCount = (cl.match(/{/g) || []).length - (cl.match(/}/g) || []).length;
              if (braceCount <= 0 && cl.includes("{")) braceCount = 1;
              j++;
              continue;
            }
            if (ifStarted && !elseStarted) {
              braceCount += (cl.match(/{/g) || []).length;
              braceCount -= (cl.match(/}/g) || []).length;
              if (braceCount <= 0 || /^\s*}\s*else/.test(cl)) {
                if (/else/.test(cl)) {
                  elseStarted = true;
                  braceCount = (cl.match(/{/g) || []).length - (cl.match(/}/g) || []).length;
                  if (braceCount <= 0 && cl.includes("{")) braceCount = 1;
                  j++;
                  continue;
                }
                break;
              }
              ifLines.push(cl);
            }
            if (elseStarted) {
              braceCount += (cl.match(/{/g) || []).length;
              braceCount -= (cl.match(/}/g) || []).length;
              if (braceCount <= 0) break;
              elseLines.push(cl);
            }
            j++;
          }

          // Determine which block is child (pid == 0) vs parent
          const ifIsChild = hasIfChild;
          const childLines = ifIsChild ? ifLines : elseLines;
          const parentLines = ifIsChild ? elseLines : ifLines;

          simulateProcess(childNode, 0, childLines, true, "0");
          simulateProcess(node, 0, parentLines, false, String(childPid));

          i = j + 1;
          continue;
        }

        // No if/else — both parent and child continue executing remaining code
        simulateProcess(childNode, i + 1, codeLines, true, "0");
      }

      depth += opens - closes;
      i++;
    }
  }

  simulateProcess(root, 0, lines, false, "-1");

  // Generate Mermaid from tree
  let chart = "graph TD\n";
  const nodeStyles: string[] = [];

  function renderNode(node: ProcessNode, depth: number) {
    const actionsStr = node.actions.length > 0 ? `\\n${node.actions.slice(0, 3).join(", ")}` : "";
    const pidLabel = `PID ${node.pid}`;
    const displayLabel = depth === 0 ? `main\\n${pidLabel}${actionsStr}` : `${node.label}\\n${pidLabel}${actionsStr}`;

    if (node.exited) {
      chart += `  ${node.id}["${displayLabel}\\n⏹ exit"]\n`;
      nodeStyles.push(`style ${node.id} fill:#1a1a2e,stroke:#e94560,color:#e94560`);
    } else if (node.waitTarget) {
      chart += `  ${node.id}["${displayLabel}\\n⏳ wait"]\n`;
      nodeStyles.push(`style ${node.id} fill:#1a1a2e,stroke:#f39c12,color:#f39c12`);
    } else if (depth === 0) {
      chart += `  ${node.id}["${displayLabel}"]\n`;
      nodeStyles.push(`style ${node.id} fill:#1a1a2e,stroke:#4e9a06,color:#4e9a06`);
    } else {
      chart += `  ${node.id}["${displayLabel}"]\n`;
      nodeStyles.push(`style ${node.id} fill:#1a1a2e,stroke:#3498db,color:#3498db`);
    }

    for (const child of node.children) {
      chart += `  ${node.id} -->|fork| ${child.id}\n`;
      renderNode(child, depth + 1);
    }
  }

  renderNode(root, 0);

  // Add pipe connections
  if (pipeCalls.length > 0) {
    pipeCalls.forEach((fd, idx) => {
      const pipeId = `PIPE${idx}`;
      chart += `  ${pipeId}(("${fd}[]\\n🔗 pipe"))\n`;
      nodeStyles.push(`style ${pipeId} fill:#0d1117,stroke:#9b59b6,color:#9b59b6`);
      chart += `  P0 -.->|pipe| ${pipeId}\n`;
      // Connect children to pipe if they exist
      if (root.children.length > 0) {
        root.children.forEach(child => {
          chart += `  ${pipeId} -.-> ${child.id}\n`;
        });
      }
    });
  }

  chart += nodeStyles.map(s => `  ${s}`).join("\n") + "\n";
  return chart;
}

function ProcessExerciseUI({ activity, codeDraft, setCodeDraft, editorLanguage, evaluatingCode, output, runOutput, editorContainerRef, editorHeight, completed, onRunCode, onCodeSubmit, onClear }: any) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const lang = editorLanguage;
  const fileName = lang === "c" ? "main.c" : lang === "cpp" ? "main.cpp" : "main." + lang;
  const runCmd = lang === "c" ? `gcc ${fileName} -o main && ./main` : lang === "cpp" ? `g++ ${fileName} -o main && ./main` : `./${fileName}`;
  
  const [mermaidChart, setMermaidChart] = useState(generateProcessMermaid(codeDraft));
  const mermaidContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMermaidChart(generateProcessMermaid(codeDraft));
  }, [codeDraft]);

  useEffect(() => {
    if (mermaidContainerRef.current && mermaidChart) {
      mermaid.initialize({ startOnLoad: false, theme: 'dark', flowchart: { htmlLabels: true, curve: 'basis' } });
      const id = `mermaid-svg-${Date.now()}`;
      mermaid.render(id, mermaidChart).then((result) => {
        if (mermaidContainerRef.current) {
          mermaidContainerRef.current.innerHTML = result.svg;
        }
      }).catch(e => { /* ignore typing syntax errors */ });
    }
  }, [mermaidChart]);

  const statementText = getCleanStatement(activity.statement, activity.title);

  return (
    <FullscreenWrapper isFullscreen={isFullscreen} onToggle={() => setIsFullscreen(!isFullscreen)} title={activity.title || "Ejercicio de Procesos"}>
      <Card className={`border-border/60 bg-background/60 flex flex-col flex-1 min-h-0`}>
        <CardContent className={`gap-4 flex flex-col p-3 md:p-4 flex-1 min-h-0`}>
          {statementText && <div className="text-sm text-muted-foreground leading-relaxed prose prose-sm max-w-none dark:prose-invert shrink-0 overflow-x-auto" dangerouslySetInnerHTML={{ __html: renderMarkdown(statementText) }} />}
          
          <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 flex-1 min-h-[400px]`}>
            <div className="flex flex-col gap-2 min-h-0">
               <div ref={editorContainerRef} className={`overflow-hidden rounded-md border border-border/60 relative flex-1 flex flex-col min-h-[320px] w-full`}>
                 <KokoWatermark />
                 <KokoEditor height="100%" minHeight="320px" language={editorLanguage} value={codeDraft} onChange={(value) => setCodeDraft(value || "")}
                   options={{ fontSize: 15, tabSize: 2, padding: { top: 12, bottom: 12 } }} />
               </div>
               
               <TerminalBlock fileName={fileName} evaluatingCode={evaluatingCode} runOutput={runOutput} output={output} completed={completed} runCmd={runCmd} onRunCode={onRunCode} onClear={onClear} />

               <div className="shrink-0 mt-1">
                 {!completed && (
                   <Button type="button" onClick={() => void onCodeSubmit()} disabled={evaluatingCode} size="sm" className="w-full">
                     {evaluatingCode ? "Evaluando..." : "Enviar respuesta"}
                   </Button>
                 )}
               </div>
            </div>

            <div className="rounded-md border border-border/60 bg-[#0d1117] relative flex items-center justify-center p-4 min-h-[250px] overflow-hidden">
               <div className="absolute top-2 left-3 z-10 text-xs text-muted-foreground font-mono bg-black/50 px-2 py-1 rounded">Jerarquía de Procesos</div>
               <div ref={mermaidContainerRef} className="w-full h-full flex items-center justify-center overflow-auto" />
            </div>
          </div>
        </CardContent>
      </Card>
    </FullscreenWrapper>
  );
}

// ═══════════════════════════════════════════════
// Shared code UI (used by code/lab/project)
// ═══════════════════════════════════════════════

function CodeExerciseUI({ activity, codeDraft, setCodeDraft, editorLanguage, evaluatingCode, output, runOutput, editorContainerRef, editorHeight, completed, onRunCode, onCodeSubmit, onClear }: any) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const lang = editorLanguage;
  const fileName = lang === "c" ? "main.c" : lang === "cpp" ? "main.cpp" : lang === "python" ? "main.py" : lang === "java" ? "Main.java" : "main." + lang;
  const runCmd = lang === "c" ? `gcc ${fileName} -o main && ./main`
    : lang === "cpp" ? `g++ ${fileName} -o main && ./main`
    : lang === "python" ? `python ${fileName}`
    : lang === "java" ? `javac ${fileName} && java Main`
    : `./${fileName}`;
  const statementText = getCleanStatement(activity.statement, activity.title);
  
  return (
    <FullscreenWrapper isFullscreen={isFullscreen} onToggle={() => setIsFullscreen(!isFullscreen)} title={activity.title || "Ejercicio de Código"}>
      <Card className={`border-border/60 bg-background/60 flex flex-col flex-1 min-h-0`}>
        <CardContent className={`gap-2 flex flex-col p-3 md:p-4 flex-1 min-h-0`}>
          {statementText && <div className="text-sm text-muted-foreground leading-relaxed prose prose-sm max-w-none dark:prose-invert shrink-0 overflow-x-auto" dangerouslySetInnerHTML={{ __html: renderMarkdown(statementText) }} />}
          <div ref={editorContainerRef} className={`overflow-hidden rounded-md border border-border/60 relative flex-1 flex flex-col min-h-[350px] w-full`}>
            <KokoWatermark />
            <KokoEditor height="100%" minHeight="350px" language={editorLanguage} value={codeDraft} onChange={(value) => setCodeDraft(value || "")}
              options={{ fontSize: 15, tabSize: 2, padding: { top: 12, bottom: 12 } }} />
          </div>
          
          <TerminalBlock fileName={fileName} evaluatingCode={evaluatingCode} runOutput={runOutput} output={output} completed={completed} runCmd={runCmd} onRunCode={onRunCode} onClear={onClear} />
          
          <div className="shrink-0 mt-1">
            {!completed && (
              <Button type="button" onClick={() => void onCodeSubmit()} disabled={evaluatingCode} size="sm" className="w-full">
                {evaluatingCode ? "Evaluando..." : "Enviar respuesta"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </FullscreenWrapper>
  );
}

// ═══════════════════════════════════════════════
// True / False
// ═══════════════════════════════════════════════

function parseActivityMeta(readingContent?: string) {
  if (!readingContent) return null;
  const sep = "\n---\n";
  const idx = readingContent.indexOf(sep);
  const jsonPart = idx >= 0 ? readingContent.slice(0, idx) : readingContent;
  try { return JSON.parse(jsonPart); } catch { return null; }
}

function TrueFalseActivity({ activity, completed, onComplete }: { activity: ContentActivity; completed: boolean; onComplete: (score: number) => void }) {
  const meta = parseActivityMeta(activity.readingContent);
  const statementText = getCleanStatement(activity.statement || (meta?.affirmation as string) || "", activity.title);
  const tfAnswer = (meta?.trueFalseAnswer as boolean) ?? null;
  const [choice, setChoice] = useState<boolean | null>(null);
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);
  if (completed || feedback === "correct") return <div className="space-y-3 rounded-xl border-2 border-emerald-500/30 bg-emerald-500/5 p-4"><p className="text-sm font-medium text-emerald-600">Actividad completada</p>{statementText && <p className="text-sm text-muted-foreground" dangerouslySetInnerHTML={{ __html: renderLatex(statementText) }} />}{(meta?.explicacion as string) && <p className="text-xs text-emerald-600 bg-emerald-500/5 rounded-lg px-3 py-1.5" dangerouslySetInnerHTML={{ __html: renderLatex(meta.explicacion as string) }} />}</div>;
  return (
    <div className="space-y-4">
      {statementText && <p className="text-sm font-medium text-foreground" dangerouslySetInnerHTML={{ __html: renderLatex(statementText) }} />}
      {feedback === "wrong" && <p className="text-sm text-red-500 font-medium">Incorrecto. Intenta de nuevo.</p>}
      <div className="flex gap-3">
        <Button variant={choice === true ? "default" : "outline"} size="sm" disabled={feedback === "wrong"} onClick={() => { setChoice(true); setFeedback(null); }}>Verdadero</Button>
        <Button variant={choice === false ? "default" : "outline"} size="sm" disabled={feedback === "wrong"} onClick={() => { setChoice(false); setFeedback(null); }}>Falso</Button>
      </div>
      <div className="flex justify-end">
        <Button type="button" size="sm" disabled={choice === null || feedback === "wrong"}
          onClick={() => { if (tfAnswer !== null && choice === tfAnswer) { setFeedback("correct"); playSound("success"); onComplete(100); } else { setFeedback("wrong"); setChoice(null); setTimeout(() => setFeedback(null), 1200); } }}>
          Confirmar
        </Button>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════
// Output Prediction
// ═══════════════════════════════════════════════

function OutputPredictionActivity({ activity, completed, onComplete }: { activity: ContentActivity; completed: boolean; onComplete: (score: number) => void }) {
  const meta = parseActivityMeta(activity.readingContent);
  const code = (meta?.predictionCode as string) || "";
  const correctOutput = (meta?.predictionOutput as string) || "";
  const statementText = getCleanStatement(activity.statement || "", activity.title);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);
  const highlightCode = (c: string) => { try { return hljs.highlightAuto(c).value; } catch { return c; } };

  // Normalize output for comparison: trim each line, ignore \r, strip trailing blank lines
  const normalizeOutput = (s: string) =>
    s.replace(/\r/g, "").split("\n").map((l) => l.trimEnd()).join("\n").trim();

  // Estimate textarea height based on expected output line count (min 3, max 12 rows)
  const expectedLines = correctOutput.replace(/\r/g, "").split("\n").length;
  const textareaRows = Math.min(12, Math.max(3, expectedLines + 1));

  const expl = (meta?.explicacion as string) || "";
  if (completed || feedback === "correct") return (
    <div className="space-y-3 rounded-xl border-2 border-emerald-500/30 bg-emerald-500/5 p-4">
      <p className="text-sm font-medium text-emerald-600">Respuesta correcta</p>
      {statementText && <p className="text-sm text-muted-foreground" dangerouslySetInnerHTML={{ __html: renderLatex(statementText) }} />}
      {code && <pre className="bg-muted/50 rounded-lg p-3 text-xs overflow-x-auto"><code className="hljs" dangerouslySetInnerHTML={{ __html: highlightCode(code) }} /></pre>}
      <p className="text-xs text-muted-foreground">Salida:</p>
      <pre className="bg-muted/50 rounded-lg px-3 py-2 text-xs font-mono whitespace-pre-wrap overflow-x-auto">{correctOutput}</pre>
      {expl && <p className="text-xs text-emerald-600 bg-emerald-500/5 rounded-lg px-3 py-1.5" dangerouslySetInnerHTML={{ __html: renderLatex(expl) }} />}
    </div>
  );
  return (
    <div className="space-y-4">
      {statementText && <p className="text-sm font-medium text-foreground" dangerouslySetInnerHTML={{ __html: renderLatex(statementText) }} />}
      {code && <pre className="bg-muted/50 rounded-lg p-3 text-xs overflow-x-auto"><code className="hljs" dangerouslySetInnerHTML={{ __html: highlightCode(code) }} /></pre>}
      {feedback === "wrong" && <p className="text-sm text-red-500 font-medium">Incorrecto. Intenta de nuevo.</p>}
      <p className="text-xs text-muted-foreground">¿Cual es la salida del codigo?</p>
      <textarea
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        rows={textareaRows}
        className="w-full rounded-md border border-border/60 bg-background/50 px-3 py-2 text-sm font-mono"
        placeholder="Escribe la salida..."
        disabled={completed}
      />
      <Button type="button" size="sm" onClick={() => {
        if (normalizeOutput(answer) === normalizeOutput(correctOutput)) {
          setFeedback("correct"); playSound("success"); onComplete(100);
        } else {
          setFeedback("wrong");
        }
      }} disabled={!answer.trim()}>Verificar</Button>
    </div>
  );
}

// ═══════════════════════════════════════════════
// Matching (click-to-connect, left-right columns)
// ═══════════════════════════════════════════════

function MatchingActivity({ activity, completed, onComplete }: { activity: ContentActivity; completed: boolean; onComplete: (score: number) => void }) {
  const meta = parseActivityMeta(activity.readingContent);
  const pairs: Array<{ left: string; right: string; id?: string }> = (meta?.matchingPairs as Array<{ left: string; right: string }>) || [];
  const rawInstructions = (meta?.instrucciones as string) || activity.statement || "";
  const instructions = getCleanStatement(rawInstructions, activity.title);
  const [draggingLeft, setDraggingLeft] = useState<number | null>(null);
  const [connections, setConnections] = useState<Record<number, number>>({});
  const [wrongAttempt, setWrongAttempt] = useState<{ left: number; right: number } | null>(null);
  const allConnected = pairs.length > 0 && pairs.every((_, i) => connections[i] !== undefined);
  const [shuffledRight] = useState<Array<{ text: string; origIdx: number }>>(() => {
    const right = pairs.map((p, i) => ({ text: p.right, origIdx: i }));
    for (let i = right.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [right[i], right[j]] = [right[j], right[i]]; }
    return right;
  });
  const handleRightClick = (rightDisplayIdx: number) => {
    if (draggingLeft === null) return;
    const leftIdx = draggingLeft;
    const rightOrigIdx = shuffledRight[rightDisplayIdx].origIdx;
    if (rightOrigIdx === leftIdx) { setConnections((prev) => ({ ...prev, [leftIdx]: rightOrigIdx })); setDraggingLeft(null); setWrongAttempt(null); playSound("success"); }
    else { setWrongAttempt({ left: leftIdx, right: rightDisplayIdx }); setTimeout(() => setWrongAttempt(null), 600); setDraggingLeft(null); }
  };
  useEffect(() => { if (allConnected && pairs.every((_, i) => connections[i] === i)) { setTimeout(() => onComplete(100), 400); } }, [connections, allConnected, pairs, onComplete]);
  const isFullyMatched = completed || (allConnected && pairs.every((_, i) => connections[i] === i));
  return (
    <div className="space-y-4">
      {instructions && <p className="text-sm font-medium text-foreground" dangerouslySetInnerHTML={{ __html: renderLatex(instructions) }} />}
      {!isFullyMatched && <p className="text-xs text-muted-foreground">{draggingLeft !== null ? "Ahora haz clic en la opcion derecha que corresponda" : "Haz clic en un elemento de la izquierda, luego en su pareja a la derecha"}</p>}
      <div className="grid grid-cols-[1fr,auto,1fr] gap-x-3 gap-y-2 items-start">
        <div className="flex flex-col gap-2">
          {pairs.map((pair, idx) => (
            <button key={idx} type="button" disabled={isFullyMatched}
              onClick={() => { if (!isFullyMatched) { if (connections[idx] !== undefined) { setConnections((prev) => { const next = { ...prev }; delete next[idx]; return next; }); } else { setDraggingLeft(idx); } } }}
              className={`rounded-lg border px-3 py-2 text-left text-sm transition ${isFullyMatched ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-600 cursor-default" : connections[idx] !== undefined ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-600" : draggingLeft === idx ? "border-primary bg-primary/10 text-foreground ring-2 ring-primary/30" : wrongAttempt?.left === idx ? "border-red-500/60 bg-red-500/10 text-red-500 animate-pulse" : "border-border/40 bg-background/50 text-muted-foreground hover:border-border/70 cursor-pointer"}`}
              dangerouslySetInnerHTML={{ __html: renderLatex(pair.left) }} />
          ))}
        </div>
        <div className="flex flex-col gap-2 pt-1">
          {pairs.map((_, idx) => (
            <div key={idx} className="flex items-center justify-center h-[42px]">
              {(isFullyMatched || connections[idx] !== undefined) ? <svg width="24" height="24" viewBox="0 0 24 24" className="text-emerald-500"><line x1="0" y1="12" x2="18" y2="12" stroke="currentColor" strokeWidth="2" /><polyline points="12,5 19,12 12,19" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
              : draggingLeft === idx ? <span className="text-primary text-lg animate-pulse">→</span>
              : <span className="text-muted-foreground/30">→</span>}
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          {shuffledRight.map((item, ri) => {
            const isConnected = isFullyMatched || Object.values(connections).includes(item.origIdx);
            const isWrong = wrongAttempt?.right === ri;
            return (
              <button key={item.origIdx} type="button" onClick={() => handleRightClick(ri)} disabled={isConnected}
                className={`rounded-lg border px-3 py-2 text-left text-sm transition ${isConnected ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-600 cursor-default" : isWrong ? "border-red-500/60 bg-red-500/10 text-red-500 animate-pulse" : draggingLeft !== null ? "border-dashed border-primary/60 bg-primary/5 text-foreground hover:bg-primary/10 cursor-pointer" : "border-border/40 bg-background/50 text-muted-foreground cursor-pointer hover:border-border/70"}`}
                dangerouslySetInnerHTML={{ __html: renderLatex(item.text) }} />
            );
          })}
        </div>
      </div>
      {!isFullyMatched && allConnected && (
        <div className="flex justify-start">
          <Button type="button" variant="outline" size="sm" onClick={() => { setConnections({}); setDraggingLeft(null); }}>Reiniciar emparejamiento</Button>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════
// Fill-in-the-blank (underscore-based, no input borders)
// ═══════════════════════════════════════════════

function FillBlankActivity({ activity, completed, onComplete }: { activity: ContentActivity; completed: boolean; onComplete: (score: number) => void }) {
  const rawText = Array.isArray(activity.statement) ? (activity.statement as unknown[]).join("\n") : (typeof activity.statement === "string" ? activity.statement : "");
  const text = getCleanStatement(rawText, activity.title) || rawText;
  const meta = parseActivityMeta(activity.readingContent);
  const inlineAnswers: string[] = [];
  const cleanText = text.replace(/_{2,}(\w*)/g, (_m: string, word: string) => { inlineAnswers.push(word || ""); return "___"; });
  const rawAnswers = (meta?.blankAnswer as string) || "";
  const commaAnswers = rawAnswers.split(",").map((s: string) => s.trim()).filter(Boolean);
  const expectedAnswers = inlineAnswers.some((a) => a) ? inlineAnswers : commaAnswers;
  const parts = cleanText.split("___");
  const [blanks, setBlanks] = useState<string[]>(() => Array(Math.max(expectedAnswers.length, 1)).fill(""));
  const [checked, setChecked] = useState(false);
  const [results, setResults] = useState<boolean[]>([]);
  const [activeBlank, setActiveBlank] = useState<number | null>(null);
  const hiddenInputRef = useRef<HTMLInputElement>(null);

  const focusBlank = (idx: number) => { setActiveBlank(idx); setTimeout(() => hiddenInputRef.current?.focus(), 0); };

  const handleHiddenKey = (e: React.KeyboardEvent) => {
    if (activeBlank === null) return;
    const word = expectedAnswers[activeBlank] || ""; const maxLen = word.length; const cur = blanks[activeBlank] || "";
    if (e.key === "Backspace") { e.preventDefault(); const next = [...blanks]; if (cur.length > 0) { next[activeBlank] = cur.slice(0, -1); } else if (activeBlank > 0) { next[activeBlank - 1] = next[activeBlank - 1].slice(0, -1); setActiveBlank(activeBlank - 1); } setBlanks(next); if (checked) setChecked(false); }
    else if (e.key === "ArrowLeft" && activeBlank > 0) { e.preventDefault(); setActiveBlank(activeBlank - 1); }
    else if (e.key === "ArrowRight" && activeBlank < expectedAnswers.length - 1) { e.preventDefault(); setActiveBlank(activeBlank + 1); }
    else if (e.key === " " || e.key === "Tab") { e.preventDefault(); if (activeBlank < expectedAnswers.length - 1) setActiveBlank(activeBlank + 1); }
    else if (e.key.length === 1 && cur.length < maxLen) { e.preventDefault(); const next = [...blanks]; next[activeBlank] = cur + e.key; setBlanks(next); if (checked) setChecked(false); if (cur.length + 1 >= maxLen && activeBlank < expectedAnswers.length - 1) setActiveBlank(activeBlank + 1); }
  };

  const handleSubmit = () => {
    const res = blanks.map((val, i) => val.trim().toLowerCase() === (expectedAnswers[i] || "").toLowerCase());
    setResults(res); setChecked(true);
    if (res.every(Boolean)) { playSound("success"); onComplete(100); }
  };

  const renderBlankChars = (blankIdx: number) => {
    const word = expectedAnswers[blankIdx] || ""; const cur = blanks[blankIdx] || ""; const maxLen = word.length;
    const isActive = activeBlank === blankIdx; const isCorrect = checked && results[blankIdx]; const isWrong = checked && !results[blankIdx];
    const cells: React.ReactNode[] = [];
    for (let i = 0; i < maxLen; i++) {
      const filled = i < cur.length; const char = filled ? cur[i] : "_";
      cells.push(<span key={i} className={`inline-block w-[18px] text-center font-mono text-base ${isCorrect ? "text-emerald-600 font-bold" : isWrong ? "text-red-500" : isActive && i === cur.length ? "text-primary" : "text-muted-foreground"} ${isActive && i === cur.length ? "animate-pulse" : ""}`}>{char}</span>);
    }
    return <span className={`inline-flex items-center gap-[2px] cursor-text select-none ${isActive ? "rounded bg-primary/5 -mx-[2px] px-[2px]" : ""}`} onClick={() => focusBlank(blankIdx)}>{cells}</span>;
  };

  const displayParts = text.replace(/_{2,}\w*/g, "___").split("___");
  const fbExpl = (meta?.explicacion as string) || "";
  if (completed) return (
    <div className="space-y-3 rounded-xl border-2 border-emerald-500/30 bg-emerald-500/5 p-4">
      <p className="text-sm font-medium text-emerald-600">Actividad completada</p>
      <p className="text-sm text-muted-foreground leading-relaxed">{displayParts.map((part, i) => (<span key={i}>{part}{i < expectedAnswers.length && <span className="inline-block mx-1 text-sm text-emerald-600 font-semibold">{expectedAnswers[i]}</span>}</span>))}</p>
      {fbExpl && <p className="text-xs text-emerald-600 bg-emerald-500/5 rounded-lg px-3 py-1.5" dangerouslySetInnerHTML={{ __html: renderLatex(fbExpl) }} />}
    </div>
  );

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground leading-relaxed">{parts.map((part, i) => (<span key={i}>{part}{i < expectedAnswers.length && renderBlankChars(i)}</span>))}</p>
      <input ref={hiddenInputRef} type="text" className="absolute opacity-0 w-0 h-0" onKeyDown={handleHiddenKey} onBlur={() => setActiveBlank(null)} autoComplete="off" />
      {checked && results.some((r) => !r) && <p className="text-sm text-red-500">Algunas respuestas son incorrectas. Revisa e intenta de nuevo.</p>}
      {!completed && (
        <div className="flex items-center gap-3">
          <Button type="button" onClick={handleSubmit} size="sm" disabled={blanks.some((b) => !b.trim())}>Verificar respuestas</Button>
          <span className="text-xs text-muted-foreground">Haz clic en un espacio para escribir</span>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════
// Short Answer
// ═══════════════════════════════════════════════

function ShortAnswerActivity({ activity, shortAnswer, setShortAnswer, submitted, setSubmitted, completed, onComplete }: {
  activity: ContentActivity; shortAnswer: string; setShortAnswer: (v: string) => void;
  submitted: boolean; setSubmitted: (v: boolean) => void; completed: boolean; onComplete: (score: number) => void;
}) {
  const meta = parseActivityMeta(activity.readingContent);
  const saExpl = (meta?.explicacion as string) || "";
  const expectedAnswer = (meta?.shortAnswer as string) || "";
  const isCompleted = completed || submitted;
  const rawStatement = Array.isArray(activity.statement) ? (activity.statement as unknown[]).join("\n") : String(activity.statement || "");
  const statementText = getCleanStatement(rawStatement, activity.title);
  return (
    <div className="space-y-3">
      {statementText && <div className="text-sm text-muted-foreground leading-relaxed prose prose-sm max-w-none dark:prose-invert" dangerouslySetInnerHTML={{ __html: renderLatex(statementText) }} />}
      <p className="text-xs text-muted-foreground/70">Escribe una respuesta concreta. Las respuestas abiertas o de opinion no pueden ser verificadas automaticamente.</p>
      {isCompleted ? (
        <div className="space-y-2 rounded-xl border border-border/40 bg-background/50 p-3">
          <p className="text-xs font-medium text-muted-foreground">Tu respuesta:</p>
          <p className="text-sm text-foreground whitespace-pre-wrap">{shortAnswer}</p>
          {expectedAnswer && <><p className="text-xs font-medium text-muted-foreground mt-3">Respuesta esperada:</p><p className="text-sm text-emerald-600 whitespace-pre-wrap">{expectedAnswer}</p></>}
          {saExpl && <p className="text-xs text-emerald-600 bg-emerald-500/5 rounded-lg px-3 py-1.5 mt-2" dangerouslySetInnerHTML={{ __html: renderLatex(saExpl) }} />}
        </div>
      ) : (
        <>
          <textarea value={shortAnswer} onChange={(e) => setShortAnswer(e.target.value)} className="min-h-24 w-full rounded-md border border-border/60 bg-background/50 px-3 py-2 text-sm" placeholder="Escribe tu respuesta..." />
          <Button type="button" onClick={() => { if (shortAnswer.trim()) { playSound("success"); setSubmitted(true); onComplete(100); } }} size="sm">Enviar respuesta</Button>
        </>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════
// Forum / Participacion en foro
// ═══════════════════════════════════════════════

function ForumActivity({ activity, completed, onComplete, onAdvance }: { activity: ContentActivity; completed: boolean; onComplete: (score: number) => void; onAdvance?: () => void }) {
  const navigate = (window as unknown as { __kokoNavigate?: (path: string) => void }).__kokoNavigate;
  const forumUrl = "/community";
  const [isAdvancing, setIsAdvancing] = useState(false);
  const advancingLockRef = useRef(false);

  useEffect(() => {
    setIsAdvancing(false);
    advancingLockRef.current = false;
  }, [activity.id]);

  const handleGoToForum = () => {
    if (navigate) { navigate(forumUrl); }
    else { window.open(forumUrl, "_blank"); }
  };

  const handleForumMarkComplete = () => {
    if (advancingLockRef.current || isAdvancing) return;
    advancingLockRef.current = true;
    setIsAdvancing(true);
    playSound("success");
    onComplete(100);
    if (onAdvance) {
      setTimeout(() => {
        onAdvance();
      }, 350);
    }
  };

  const statementText = getCleanStatement(activity.statement, activity.title);

  if (completed) {
    return (
      <div className="space-y-3 rounded-xl border-2 border-emerald-500/30 bg-emerald-500/5 p-4">
        <p className="text-sm font-medium text-emerald-600">Participacion registrada</p>
        {statementText && (
          <div className="text-sm text-muted-foreground leading-relaxed prose prose-sm max-w-none dark:prose-invert"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(statementText) }} />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {statementText && (
        <div className="text-sm text-muted-foreground leading-relaxed prose prose-sm max-w-none dark:prose-invert"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(statementText) }} />
      )}
      <div className="rounded-xl border-2 border-primary/20 bg-primary/5 p-5 space-y-4">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <MessageSquare size={24} className="text-primary" />
          </div>
          <div className="space-y-2 flex-1">
            <p className="text-sm font-semibold text-foreground">
              Participacion en el foro
            </p>
            <p className="text-sm text-muted-foreground">
              Para completar esta actividad, debes participar en el foro de la comunidad
              creando un nuevo post o respondiendo a uno existente sobre el tema indicado.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button type="button" onClick={handleGoToForum} size="sm" className="gap-2">
            <ExternalLink size={14} />
            Ir al foro de la comunidad
          </Button>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Button
          type="button"
          onClick={handleForumMarkComplete}
          disabled={isAdvancing}
          variant="outline"
          size="sm"
          className="gap-1.5 transition-all"
        >
          {isAdvancing ? (
            <>
              <Check className="h-4 w-4 text-emerald-500 animate-in fade-in" />
              <span className="text-emerald-600 font-medium">Completado</span>
            </>
          ) : (
            "Marcar como completado"
          )}
        </Button>
        <span className="text-xs text-muted-foreground">
          Haz clic despues de haber publicado en el foro.
        </span>
      </div>
    </div>
  );
}

export default ActivityRenderer;
