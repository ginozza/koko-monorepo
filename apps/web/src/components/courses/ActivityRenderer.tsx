import { useMemo, useState } from "react";
import Editor from "@monaco-editor/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { playSound } from "@/lib/sound";

type ActivityType = "exercise" | "exam" | "project" | "lab" | "reading" | "mcq" | "video" | "true_false" | "fill_blank" | "short_answer" | "output_prediction" | "matching" | "code";

interface ContentActivity {
  id: string;
  title: string;
  type: ActivityType;
  statement: string;
  language?: string;
  runtimeProfile?: string;
  requiresPosix?: boolean;
  requiresLibraries?: boolean;
  testCases?: Array<{ input: string; expectedOutput: string }>;
  xpReward?: number;
  readingContent?: string;
  options?: string[];
  correctIndexes?: number[];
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
  }) => Promise<{
    score: number;
    feedback: string;
    testCases: Array<{ input: string; expected: string; actual: string; passed: boolean }>;
  }>;
};

const codeTypes = new Set(["exercise", "exam", "project", "lab", "code"]);

const typeLabel: Record<string, string> = {
  lab: "Laboratorio", project: "Proyecto", exam: "Examen", exercise: "Ejercicio",
  reading: "Lectura", mcq: "Quiz", video: "Video", true_false: "V/F",
  fill_blank: "Completar", short_answer: "Resp. corta", output_prediction: "Predicción",
  matching: "Emparejar", code: "Código",
};

const ActivityRenderer = ({ activity, completed, onComplete, onRunCode }: ActivityRendererProps) => {
  const [codeDraft, setCodeDraft] = useState("// escribe tu solucion aqui\n");
  const [evaluatingCode, setEvaluatingCode] = useState(false);
  const [output, setOutput] = useState<Array<{ input: string; expected: string; actual: string; passed: boolean }>>([]);
  const [mcqChoice, setMcqChoice] = useState(-1);
  const [mcqAttempts, setMcqAttempts] = useState(0);
  const [mcqFeedback, setMcqFeedback] = useState<"correct" | "wrong" | null>(null);
  const [shortAnswer, setShortAnswer] = useState("");

  const isCode = codeTypes.has(activity.type);
  const label = typeLabel[activity.type] || activity.type;

  const editorLanguage = useMemo(() => {
    const normalized = (activity.language || "text").toLowerCase();
    return normalized === "c++" ? "cpp" : normalized;
  }, [activity.language]);

  const handleMarkComplete = () => {
    playSound("success");
    onComplete(activity.id, 100);
  };

  const handleMCQSubmit = () => {
    if (mcqChoice < 0) return;
    const isCorrect = activity.correctIndexes?.includes(mcqChoice);
    if (isCorrect) {
      setMcqFeedback("correct");
      playSound("success");
      setTimeout(() => onComplete(activity.id, 100), 600);
    } else {
      setMcqFeedback("wrong");
      setMcqAttempts((n) => n + 1);
      setTimeout(() => {
        setMcqFeedback(null);
        setMcqChoice(-1);
      }, 1200);
    }
  };

  const handleCodeSubmit = async () => {
    if (!onRunCode) {
      onComplete(activity.id, 100);
      return;
    }

    setEvaluatingCode(true);
    try {
      const evaluated = await onRunCode({
        activityID: activity.id,
        contentID: activity.id,
        language: activity.language || "text",
        runtimeProfile: activity.runtimeProfile,
        code: codeDraft,
      });
      setOutput(evaluated.testCases);
      if (evaluated.score > 0) playSound("success");
      onComplete(activity.id, evaluated.score);
    } finally {
      setEvaluatingCode(false);
    }
  };

  const renderMarkdown = (md: string) => {
    if (!md) return "";
    const lines = md.replace(/\r/g, "").split("\n");
    const html: string[] = [];
    let i = 0;

    const formatInline = (text: string) =>
      text.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/\*(.+?)\*/g, "<em>$1</em>")
          .replace(/`(.+?)`/g, "<code class=\"bg-muted px-1 rounded text-xs\">$1</code>");

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) { i++; continue; }

      if (trimmed.startsWith("```")) {
        const codeLines: string[] = [];
        i++;
        while (i < lines.length && !lines[i].trim().startsWith("```")) {
          codeLines.push(lines[i]);
          i++;
        }
        html.push(`<pre class="bg-muted/50 rounded-lg p-3 text-xs overflow-x-auto my-2"><code>${codeLines.join("\n")}</code></pre>`);
        i++;
        continue;
      }

      if (/^#{1,3}\s+/.test(trimmed)) {
        const level = trimmed.match(/^(#{1,3})/)![1].length;
        const text = trimmed.replace(/^#{1,3}\s+/, "");
        const tag = level === 1 ? "h2" : level === 2 ? "h3" : "h4";
        html.push(`<${tag} class="font-semibold text-foreground mt-4 mb-2">${formatInline(text)}</${tag}>`);
        i++;
        continue;
      }

      if (trimmed.startsWith(">")) {
        const quoteLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          quoteLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i++;
        }
        html.push(`<blockquote class="border-l-2 border-primary/50 pl-4 italic text-muted-foreground my-2">${quoteLines.map(formatInline).join("<br />")}</blockquote>`);
        continue;
      }

      if (trimmed.startsWith("---")) {
        html.push('<hr class="my-4 border-border/40" />');
        i++;
        continue;
      }

      if (/^\s*[-*]\s+/.test(trimmed)) {
        const items: string[] = [];
        while (i < lines.length && /^\s*[-*]\s+/.test(lines[i].trim())) {
          items.push(lines[i].trim().replace(/^\s*[-*]\s+/, ""));
          i++;
        }
        html.push(`<ul class="list-disc pl-5 space-y-1 my-2">${items.map(item => `<li class="text-muted-foreground text-sm">${formatInline(item)}</li>`).join("")}</ul>`);
        continue;
      }

      const paraLines: string[] = [trimmed];
      i++;
      while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|>|```|\s*[-*]\s|---)/.test(lines[i].trim())) {
        paraLines.push(lines[i].trim());
        i++;
      }
      html.push(`<p class="text-muted-foreground text-sm leading-relaxed my-1">${formatInline(paraLines.join(" "))}</p>`);
    }

    return html.join("\n");
  };

  if (activity.type === "reading" || activity.type === "true_false" || activity.type === "output_prediction" || activity.type === "matching" || activity.type === "video") {
    return (
      <div className="space-y-3">
        <Badge variant={completed ? "default" : "outline"}>{completed ? "Completado" : label}</Badge>
        {activity.readingContent || activity.statement ? (
          <div
            className="text-sm text-muted-foreground leading-relaxed prose prose-sm max-w-none dark:prose-invert"
            dangerouslySetInnerHTML={{
              __html: renderMarkdown(activity.readingContent || activity.statement || ""),
            }}
          />
        ) : (
          <p className="text-sm text-muted-foreground py-4">El contenido de esta lectura estará disponible pronto.</p>
        )}
        {!completed && (
          <Button type="button" onClick={handleMarkComplete} variant="outline" size="sm">
            Marcar como completado
          </Button>
        )}
      </div>
    );
  }

  if (activity.type === "mcq") {
    const mcqCompleted = completed || mcqFeedback === "correct";
    return (
      <div className="space-y-3">
        <Badge variant={mcqCompleted ? "default" : "outline"}>{mcqCompleted ? "Completado" : label}</Badge>
        {activity.statement && <p className="text-sm font-medium text-foreground">{activity.statement}</p>}
        {mcqFeedback === "wrong" && (
          <p className="text-sm text-red-500 font-medium">Incorrecto. Intenta de nuevo.</p>
        )}
        <p className="text-xs text-muted-foreground">Selecciona la opción correcta:</p>
        <div className="space-y-2">
          {(activity.options?.length ? activity.options : ["Opción 1", "Opción 2", "Opción 3", "Opción 4"]).map((opt, i) => (
            <button
              key={i}
              type="button"
              onClick={() => { if (!mcqCompleted && mcqFeedback !== "wrong") setMcqChoice(i); }}
              disabled={mcqCompleted}
              className={`w-full rounded-lg border px-4 py-3 text-left text-sm transition ${
                mcqCompleted && activity.correctIndexes?.includes(i)
                  ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-600"
                  : mcqFeedback === "wrong" && mcqChoice === i
                  ? "border-red-500/60 bg-red-500/10 text-red-500"
                  : mcqChoice === i
                  ? "border-primary/60 bg-primary/10 text-foreground"
                  : "border-border/40 bg-background/50 text-muted-foreground hover:border-border/70"
              }`}
            >
              {opt}
            </button>
          ))}
        </div>
        {!mcqCompleted && mcqFeedback !== "wrong" && (
          <Button type="button" onClick={handleMCQSubmit} disabled={mcqChoice < 0} size="sm">
            Confirmar respuesta
          </Button>
        )}
      </div>
    );
  }

  if (activity.type === "short_answer" || activity.type === "fill_blank") {
    return (
      <div className="space-y-3">
        <Badge variant={completed ? "default" : "outline"}>{completed ? "Completado" : label}</Badge>
        {activity.statement && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{activity.statement}</p>}
        <textarea
          value={shortAnswer}
          onChange={(e) => setShortAnswer(e.target.value)}
          disabled={completed}
          className="min-h-24 w-full rounded-md border border-border/60 bg-background/50 px-3 py-2 text-sm"
          placeholder="Escribe tu respuesta..."
        />
        {!completed && (
          <Button type="button" onClick={() => { if (shortAnswer.trim()) { playSound("success"); onComplete(activity.id, 100); } }} size="sm">
            Enviar respuesta
          </Button>
        )}
      </div>
    );
  }

  return (
    <Card className="border-border/60 bg-background/60">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <Badge variant={completed ? "default" : "outline"}>{completed ? "Completado" : label}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="overflow-hidden rounded-md border border-border/60">
          <Editor
            height="420px"
            language={editorLanguage}
            value={codeDraft}
            onChange={(value) => setCodeDraft(value || "")}
            theme="vs-dark"
            options={{
              minimap: { enabled: false },
              fontSize: 15,
              lineNumbers: "on",
              automaticLayout: true,
              scrollBeyondLastLine: false,
              tabSize: 2,
              wordWrap: "off",
              padding: { top: 12, bottom: 12 },
              fontFamily: "Cascadia Code, Fira Code, Consolas, 'Courier New', monospace",
              fontLigatures: true,
              renderWhitespace: "boundary",
              cursorBlinking: "smooth",
              smoothScrolling: true,
            }}
          />
        </div>
        <Button type="button" onClick={() => void handleCodeSubmit()} disabled={evaluatingCode}>
          {evaluatingCode ? "Evaluando..." : "Enviar respuesta"}
        </Button>
        {output.length > 0 ? (
          <div className="space-y-2 rounded-md border border-border/60 bg-card/40 p-3 text-xs">
            {output.map((item, index) => (
              <div key={`${activity.id}-tc-${index}`} className="rounded border border-border/40 px-2 py-1">
                <p className="text-foreground">Caso {index + 1}: {item.passed ? "OK" : "Fallo"}</p>
                <p className="text-muted-foreground">Esperado: {item.expected}</p>
                <p className="text-muted-foreground">Actual: {item.actual}</p>
              </div>
            ))}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
};

export default ActivityRenderer;
