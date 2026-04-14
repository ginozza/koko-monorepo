import { useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CourseActivity } from "@/lib/courseCatalog";

type ActivityRendererProps = {
  activity: CourseActivity;
  completed: boolean;
  onComplete: (activityID: string, score: number) => void;
  onRunCode?: (params: {
    activityID: string;
    contentID?: string;
    language: string;
    code: string;
  }) => Promise<{
    score: number;
    feedback: string;
    testCases: Array<{ input: string; expected: string; actual: string; passed: boolean }>;
  }>;
};

const ActivityRenderer = ({ activity, completed, onComplete, onRunCode }: ActivityRendererProps) => {
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [mcqFeedback, setMcqFeedback] = useState("");
  const [codeDraft, setCodeDraft] = useState(activity.type === "code" ? activity.starter : "");
  const [codeFeedback, setCodeFeedback] = useState("");
  const [codeTestCases, setCodeTestCases] = useState<Array<{ input: string; expected: string; actual: string; passed: boolean }>>([]);
  const [evaluatingCode, setEvaluatingCode] = useState(false);
  const [videoAcknowledge, setVideoAcknowledge] = useState(false);

  const typeLabel = useMemo(() => {
    if (activity.type === "mcq") {
      return "Pregunta multiple";
    }
    if (activity.type === "code") {
      return "Laboratorio de codigo";
    }
    return "Video checkpoint";
  }, [activity.type]);

  const onSubmitMCQ = () => {
    if (activity.type !== "mcq" || selectedOption === null) {
      return;
    }

    const correct = selectedOption === activity.correctIndex;
    const score = correct ? 100 : 40;
    setMcqFeedback(correct ? "Respuesta correcta." : `Respuesta no correcta. ${activity.explanation}`);
    onComplete(activity.id, score);
  };

  const onSubmitCode = async () => {
    if (activity.type !== "code") {
      return;
    }

    if (onRunCode && activity.contentId) {
      setEvaluatingCode(true);
      try {
        const evaluated = await onRunCode({
          activityID: activity.id,
          contentID: activity.contentId,
          language: activity.language,
          code: codeDraft,
        });

        setCodeFeedback(evaluated.feedback);
        setCodeTestCases(evaluated.testCases);
        onComplete(activity.id, evaluated.score);
      } catch {
        setCodeFeedback("No se pudo evaluar el codigo en este momento.");
      } finally {
        setEvaluatingCode(false);
      }
      return;
    }

    const normalizedDraft = codeDraft.toLowerCase();
    const matchedHints = activity.successHints.filter((hint) => normalizedDraft.includes(hint.toLowerCase())).length;
    const ratio = activity.successHints.length === 0 ? 1 : matchedHints / activity.successHints.length;
    const score = ratio >= 0.7 ? 100 : 55;

    if (ratio >= 0.7) {
      setCodeFeedback("Solucion validada para avance de clase.");
    } else {
      setCodeFeedback("La solucion aun no cumple todos los criterios esperados.");
    }
    onComplete(activity.id, score);
  };

  const onSubmitVideo = () => {
    if (activity.type !== "video" || !videoAcknowledge) {
      return;
    }

    onComplete(activity.id, 100);
  };

  return (
    <Card className="border-border/60 bg-background/60">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base text-foreground">{activity.title}</CardTitle>
          <Badge variant={completed ? "default" : "outline"}>{completed ? "Completado" : typeLabel}</Badge>
        </div>
        {activity.type === "code" ? (
          <CardDescription className="text-xs">Lenguaje sugerido: {activity.language}</CardDescription>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-3">
        {activity.type === "mcq" ? (
          <>
            <p className="text-sm text-foreground">{activity.question}</p>
            <div className="space-y-2">
              {activity.options.map((option, index) => (
                <button
                  key={option}
                  type="button"
                  className={`w-full rounded-md border px-3 py-2 text-left text-sm transition ${
                    selectedOption === index
                      ? "border-primary/60 bg-primary/10 text-foreground"
                      : "border-border/60 bg-card/40 text-muted-foreground"
                  }`}
                  onClick={() => setSelectedOption(index)}
                >
                  {option}
                </button>
              ))}
            </div>
            <Button type="button" onClick={onSubmitMCQ} disabled={selectedOption === null}>
              Validar respuesta
            </Button>
            {mcqFeedback ? <p className="text-xs text-muted-foreground">{mcqFeedback}</p> : null}
          </>
        ) : null}

        {activity.type === "code" ? (
          <>
            <p className="text-sm text-foreground">{activity.prompt}</p>
            <Textarea
              className="min-h-[220px] font-mono text-xs"
              value={codeDraft}
              onChange={(event) => setCodeDraft(event.target.value)}
            />
            <Button type="button" onClick={() => void onSubmitCode()} disabled={evaluatingCode}>
              {evaluatingCode ? "Evaluando..." : "Evaluar codigo"}
            </Button>
            {codeFeedback ? <p className="text-xs text-muted-foreground">{codeFeedback}</p> : null}
            {codeTestCases.length > 0 ? (
              <div className="space-y-1 rounded-md border border-border/60 bg-card/40 p-2 text-xs">
                {codeTestCases.map((item, index) => (
                  <div key={`${activity.id}-tc-${index}`} className="rounded border border-border/40 px-2 py-1">
                    <p className="text-foreground">Caso {index + 1}: {item.passed ? "OK" : "Fallo"}</p>
                    <p className="text-muted-foreground">Esperado: {item.expected}</p>
                    <p className="text-muted-foreground">Actual: {item.actual}</p>
                  </div>
                ))}
              </div>
            ) : null}
          </>
        ) : null}

        {activity.type === "video" ? (
          <>
            <div className="aspect-video overflow-hidden rounded-lg border border-border/60 bg-black/40">
              <iframe
                title={activity.title}
                src={activity.videoUrl}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <p className="text-sm text-foreground">{activity.prompt}</p>
            <div className="rounded-md border border-border/60 bg-card/40 px-3 py-2 text-xs text-muted-foreground">
              Checkpoint: {activity.checkpoint}
            </div>
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={videoAcknowledge ? "Checkpoint confirmado" : "Marca el checkpoint para continuar"}
                className="h-9 text-xs"
              />
              <Button type="button" variant={videoAcknowledge ? "default" : "outline"} onClick={() => setVideoAcknowledge((value) => !value)}>
                {videoAcknowledge ? "Listo" : "Confirmar"}
              </Button>
            </div>
            <Button type="button" onClick={onSubmitVideo} disabled={!videoAcknowledge}>
              Registrar avance
            </Button>
          </>
        ) : null}
      </CardContent>
    </Card>
  );
};

export default ActivityRenderer;
