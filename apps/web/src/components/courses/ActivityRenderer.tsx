import { useMemo, useState } from "react";
import Editor from "@monaco-editor/react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CourseActivity } from "@/lib/courseCatalog";

type ActivityRendererProps = {
  activity: CourseActivity;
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
  const [selectedOptions, setSelectedOptions] = useState<number[]>([]);
  const [codeDraft, setCodeDraft] = useState(activity.type === "code" ? activity.starter : "");
  const [codeTestCases, setCodeTestCases] = useState<Array<{ input: string; expected: string; actual: string; passed: boolean }>>([]);
  const [evaluatingCode, setEvaluatingCode] = useState(false);
  const [videoAcknowledge, setVideoAcknowledge] = useState(false);
  const [feedbackModal, setFeedbackModal] = useState({
    open: false,
    title: "",
    description: "",
  });

  const openFeedbackModal = (title: string, description: string) => {
    setFeedbackModal({
      open: true,
      title,
      description,
    });
  };

  const typeLabel = useMemo(() => {
    if (activity.type === "mcq") {
      return "Pregunta multiple";
    }
    if (activity.type === "code") {
      return "Laboratorio de codigo";
    }
    return "Video checkpoint";
  }, [activity.type]);

  const editorLanguage = useMemo(() => {
    if (activity.type !== "code") {
      return "plaintext";
    }

    const normalized = activity.language.toLowerCase();
    if (normalized === "c++") {
      return "cpp";
    }
    return normalized;
  }, [activity]);

  const runtimeProfile = useMemo(() => {
    if (activity.type !== "code") {
      return undefined;
    }
    if (activity.runtimeProfile) {
      return activity.runtimeProfile;
    }
    if (activity.requiresPosix && activity.requiresLibraries) {
      return "posix-libs";
    }
    if (activity.requiresPosix) {
      return "posix";
    }
    if (activity.requiresLibraries) {
      return "libs";
    }
    return activity.language.toLowerCase() === "python" ? "minimal" : "posix";
  }, [activity]);

  const expectedCorrectIndexes = useMemo(() => {
    if (activity.type !== "mcq") {
      return [];
    }

    const unique = Array.isArray(activity.correctIndices) && activity.correctIndices.length > 0
      ? Array.from(new Set(activity.correctIndices))
      : [activity.correctIndex];

    return unique.sort((a, b) => a - b);
  }, [activity]);

  const isMultiSelectMCQ = expectedCorrectIndexes.length > 1;

  const onSubmitMCQ = () => {
    if (activity.type !== "mcq" || selectedOptions.length === 0) {
      return;
    }

    const normalizedSelected = Array.from(new Set(selectedOptions)).sort((a, b) => a - b);
    const correct = normalizedSelected.length === expectedCorrectIndexes.length
      && normalizedSelected.every((item, index) => item === expectedCorrectIndexes[index]);
    const score = correct ? 100 : 40;
    openFeedbackModal(
      correct ? "Respuesta correcta" : "Respuesta no correcta",
      correct ? "Buen trabajo. Puedes continuar." : activity.explanation,
    );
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
          runtimeProfile,
          code: codeDraft,
        });

        setCodeTestCases(evaluated.testCases);
        openFeedbackModal(
          evaluated.score >= 100 ? "Laboratorio aprobado" : "Resultado de evaluación",
          evaluated.feedback,
        );
        onComplete(activity.id, evaluated.score);
      } catch {
        openFeedbackModal("Error de evaluación", "No se pudo evaluar el código en este momento.");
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
      openFeedbackModal("Solución validada", "La solución fue validada para avance de clase.");
    } else {
      openFeedbackModal("Ajustes pendientes", "La solución aún no cumple todos los criterios esperados.");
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
                    selectedOptions.includes(index)
                      ? "border-primary/60 bg-primary/10 text-foreground"
                      : "border-border/60 bg-card/40 text-muted-foreground"
                  }`}
                  onClick={() => {
                    if (isMultiSelectMCQ) {
                      setSelectedOptions((current) => (
                        current.includes(index)
                          ? current.filter((item) => item !== index)
                          : [...current, index]
                      ));
                      return;
                    }
                    setSelectedOptions([index]);
                  }}
                >
                  {option}
                </button>
              ))}
            </div>
            {isMultiSelectMCQ ? <p className="text-xs text-muted-foreground">Selecciona todas las opciones correctas.</p> : null}
            <Button type="button" onClick={onSubmitMCQ} disabled={selectedOptions.length === 0}>
              Validar respuesta
            </Button>
          </>
        ) : null}

        {activity.type === "code" ? (
          <>
            <p className="text-sm text-foreground">{activity.prompt}</p>
            <div className="overflow-hidden rounded-md border border-border/60">
              <Editor
                height="560px"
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
            <Button type="button" onClick={() => void onSubmitCode()} disabled={evaluatingCode}>
              {evaluatingCode ? "Evaluando..." : "Evaluar codigo"}
            </Button>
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

      <Dialog
        open={feedbackModal.open}
        onOpenChange={(open) => setFeedbackModal((current) => ({ ...current, open }))}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{feedbackModal.title}</DialogTitle>
            <DialogDescription>{feedbackModal.description}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" onClick={() => setFeedbackModal((current) => ({ ...current, open: false }))}>
              Entendido
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default ActivityRenderer;
