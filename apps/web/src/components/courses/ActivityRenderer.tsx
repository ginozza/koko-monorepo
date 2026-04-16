import { useMemo, useState } from "react";
import Editor from "@monaco-editor/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

interface ContentActivity {
  id: string;
  title: string;
  type: "exercise" | "exam" | "project" | "lab";
  statement: string;
  language?: string;
  runtimeProfile?: string;
  requiresPosix?: boolean;
  requiresLibraries?: boolean;
  testCases?: Array<{ input: string; expectedOutput: string }>;
  xpReward?: number;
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

const ActivityRenderer = ({ activity, completed, onComplete, onRunCode }: ActivityRendererProps) => {
  const [codeDraft, setCodeDraft] = useState("// escribe tu solucion aqui\n");
  const [evaluatingCode, setEvaluatingCode] = useState(false);
  const [output, setOutput] = useState<Array<{ input: string; expected: string; actual: string; passed: boolean }>>([]);

  const editorLanguage = useMemo(() => {
    const normalized = (activity.language || "text").toLowerCase();
    return normalized === "c++" ? "cpp" : normalized;
  }, [activity.language]);

  const typeLabel = useMemo(() => {
    switch (activity.type) {
      case "lab":
        return "Laboratorio";
      case "project":
        return "Proyecto";
      case "exam":
        return "Examen";
      default:
        return "Ejercicio";
    }
  }, [activity.type]);

  const handleSubmit = async () => {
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
      onComplete(activity.id, evaluated.score);
    } finally {
      setEvaluatingCode(false);
    }
  };

  return (
    <Card className="border-border/60 bg-background/60">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base text-foreground">{activity.title}</CardTitle>
          <Badge variant={completed ? "default" : "outline"}>{completed ? "Completado" : typeLabel}</Badge>
        </div>
        <CardDescription className="text-xs">{activity.statement}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="rounded-md border border-border/60 bg-card/40 p-3 text-sm text-muted-foreground">
          {activity.statement}
        </div>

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

        <Button type="button" onClick={() => void handleSubmit()} disabled={evaluatingCode}>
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
