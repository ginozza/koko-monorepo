import { useState } from "react";
import { KokoEditor } from "@/components/common/KokoEditor";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AlertTriangle, FileText, Code, CheckCircle2, Loader2 } from "lucide-react";
import { playSound } from "@/lib/sound";
import { KokoWatermark } from "./KokoWatermark";
import { stripLeadingTitle } from "./ActivityRenderer";

interface ExamQuestion {
  id: string;
  statement: string;
  options: string[];
  correctIndex: number;
}

interface TestCase {
  id: string;
  input: string;
  expectedOutput: string;
  hidden?: boolean;
}

interface Props {
  title?: string;
  statement?: string;
  readingContent?: string;
  examMode?: "mcq" | "code";
  examQuestions?: ExamQuestion[];
  testCases?: TestCase[];
  language?: string;
  starterCode?: string;
  completed: boolean;
  evaluatingCode?: boolean;
  output?: { passed: boolean; expected: string; actual: string }[];
  onComplete: (score: number) => void;
  onCodeSubmit: () => Promise<void>;
  codeDraft: string;
  onCodeChange: (value: string) => void;
}

export function ExamRenderer({
  title, statement, readingContent, examMode, examQuestions, testCases,
  language, starterCode, completed, evaluatingCode, output,
  onComplete, onCodeSubmit, codeDraft, onCodeChange,
}: Props) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showCode, setShowCode] = useState(examMode === "code");
  const [submitted, setSubmitted] = useState(false);

  const mode = examMode || "mcq";
  const questions = examQuestions || [];
  const hasCodeTests = testCases && testCases.length > 0;

  const editorLanguage = language === "c" ? "c" : "python";

  const handleMCQSubmit = () => {
    if (questions.length === 0) return;
    let correct = 0;
    questions.forEach((q) => {
      if (answers[q.id] === q.correctIndex) correct++;
    });
    const score = Math.round((correct / questions.length) * 100);
    playSound(score >= 60 ? "success" : "error");
    setSubmitted(true);
    onComplete(score);
  };

  if (completed || submitted) {
    return (
      <div className="space-y-3 rounded-xl border-2 border-emerald-500/30 bg-emerald-500/5 p-5">
        <div className="flex items-center gap-2 text-emerald-500">
          <CheckCircle2 className="h-5 w-5" />
          <span className="text-sm font-bold">Examen completado</span>
        </div>
        <p className="text-xs text-muted-foreground">Tus respuestas han sido enviadas.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Exam header */}
      <div className="rounded-xl border-2 border-amber-500/30 bg-amber-500/5 p-4">
        <div className="flex items-center gap-2 text-amber-600 mb-2">
          <AlertTriangle className="h-5 w-5" />
          <span className="text-sm font-bold uppercase tracking-wide">Examen</span>
          {mode === "code" && (
            <span className="text-[10px] bg-amber-500/20 text-amber-600 rounded-full px-2 py-0.5">Código</span>
          )}
        </div>
        {statement && (!title || statement.trim().toLowerCase() !== title.trim().toLowerCase()) && (
          <p className="text-sm font-medium text-foreground mb-2">{statement}</p>
        )}
        {readingContent && (
          <div
            className="text-sm text-muted-foreground leading-relaxed prose prose-sm max-w-none dark:prose-invert"
            dangerouslySetInnerHTML={{ __html: stripLeadingTitle(readingContent, title) }}
          />
        )}

        {/* Mode toggle for code exams */}
        {mode === "code" && (
          <div className="flex gap-2 mt-3">
            <Button
              type="button"
              size="sm"
              variant={!showCode ? "default" : "outline"}
              onClick={() => setShowCode(false)}
            >
              <FileText className="h-3.5 w-3.5 mr-1" /> Hoja de examen
            </Button>
            <Button
              type="button"
              size="sm"
              variant={showCode ? "default" : "outline"}
              onClick={() => setShowCode(true)}
            >
              <Code className="h-3.5 w-3.5 mr-1" /> Editor de código
            </Button>
          </div>
        )}
      </div>

      {/* Code editor panel (for code exams) */}
      {mode === "code" && showCode && (
        <Card className="border-border/60 bg-background/60">
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              {statement && (!title || statement.trim().toLowerCase() !== title.trim().toLowerCase())
                ? statement
                : "Escribe tu solución:"}
            </p>
            <div className="overflow-hidden rounded-md border border-border/60 relative flex-1 flex flex-col min-h-[350px] h-[400px] w-full">
              <KokoWatermark />
              <KokoEditor
                height="100%"
                minHeight="350px"
                language={editorLanguage}
                value={codeDraft}
                onChange={(value) => onCodeChange(value || "")}
                options={{
                  padding: { top: 12, bottom: 12 },
                }}
              />
            </div>
            <Button type="button" onClick={onCodeSubmit} disabled={evaluatingCode} size="sm">
              {evaluatingCode ? "Evaluando..." : "Enviar y calificar"}
            </Button>
            {output && output.length > 0 && (
              <div className="space-y-2 rounded-md border border-border/60 bg-card/40 p-3 text-xs">
                {output.map((item, index) => (
                  <div key={index} className="rounded border border-border/40 px-2 py-1">
                    <p className="text-foreground">Caso {index + 1}: {item.passed ? "OK" : "Fallo"}</p>
                    <p className="text-muted-foreground">Esperado: {item.expected}</p>
                    <p className="text-muted-foreground">Actual: {item.actual}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* MCQ exam sheet */}
      {(mode === "mcq" || !showCode) && questions.length > 0 && (
        <div className="space-y-6">
          {questions.map((q, qi) => (
            <div key={q.id} className="rounded-xl border border-border/40 bg-background/50 p-4">
              <p className="text-sm font-medium text-foreground mb-1">
                <span className="text-muted-foreground mr-1">{qi + 1}.</span>
                {q.statement || `Pregunta ${qi + 1}`}
              </p>
              <div className="space-y-1.5 mt-3">
                {(q.options && q.options.length >= 2 ? q.options : ["Opción A", "Opción B", "Opción C", "Opción D"]).map((opt, oi) => (
                  <label
                    key={oi}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 cursor-pointer transition text-sm ${
                      answers[q.id] === oi
                        ? "border-primary/60 bg-primary/10 text-foreground"
                        : "border-border/30 hover:border-border/60 text-muted-foreground"
                    }`}
                  >
                    <input
                      type="radio"
                      name={`exam-q-${q.id}`}
                      checked={answers[q.id] === oi}
                      onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: oi }))}
                      className="sr-only"
                    />
                    <span className="flex h-5 w-5 items-center justify-center rounded-full border-2 text-xs font-bold shrink-0"
                      style={{
                        borderColor: answers[q.id] === oi ? "currentColor" : undefined,
                      }}
                    >
                      {String.fromCharCode(65 + oi)}
                    </span>
                    <span>{opt}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}

          {mode === "mcq" && (
            <Button
              type="button"
              onClick={handleMCQSubmit}
              disabled={Object.keys(answers).length < questions.length}
              className="w-full"
            >
              Entregar examen
            </Button>
          )}
        </div>
      )}

      {/* Code exam without questions: just show code panel */}
      {mode === "code" && questions.length === 0 && !showCode && (
        <p className="text-xs text-muted-foreground text-center py-4">
          Activa el editor de código para escribir tu solución.
        </p>
      )}
    </div>
  );
}
