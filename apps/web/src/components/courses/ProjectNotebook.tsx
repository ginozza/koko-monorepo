import { useState, useRef, useEffect } from "react";
import { KokoEditor } from "@/components/common/KokoEditor";
import { Button } from "@/components/ui/button";
import { KokoWatermark } from "./KokoWatermark";
import { Play, Plus, Trash2, Loader2, CheckCircle2, Terminal } from "lucide-react";
import { stripLeadingTitle } from "./ActivityRenderer";

interface CellOutput {
  stdout: string;
  stderr: string;
  exitCode: number;
  error?: string;
}

interface NotebookCell {
  id: string;
  code: string;
  output?: CellOutput;
  running: boolean;
}

interface Props {
  title?: string;
  statement?: string;
  readingContent?: string;
  language?: string;
  starterCode?: string;
  completed: boolean;
  onComplete: (score: number) => void;
}

const API = "/api";

export function ProjectNotebook({ title, statement, readingContent, language, starterCode, completed, onComplete }: Props) {
  const [cells, setCells] = useState<NotebookCell[]>([
    { id: `cell-${Date.now()}`, code: starterCode || "", running: false },
  ]);
  const [submitted, setSubmitted] = useState(completed);
  const editorLanguage = language === "c" ? "c" : "python";

  const addCell = () => {
    setCells((prev) => [...prev, { id: `cell-${Date.now()}`, code: "", running: false }]);
  };

  const removeCell = (id: string) => {
    setCells((prev) => (prev.length > 1 ? prev.filter((c) => c.id !== id) : prev));
  };

  const updateCellCode = (id: string, code: string) => {
    setCells((prev) => prev.map((c) => (c.id === id ? { ...c, code } : c)));
  };

  const runCell = async (cellId: string) => {
    setCells((prev) => prev.map((c) => (c.id === cellId ? { ...c, running: true, output: undefined } : c)));

    const cell = cells.find((c) => c.id === cellId);
    if (!cell) return;

    try {
      const res = await fetch(`${API}/content/execute`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language: editorLanguage,
          code: cell.code,
          stdin: "",
          timeoutSeconds: 15,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setCells((prev) =>
          prev.map((c) =>
            c.id === cellId
              ? { ...c, running: false, output: { stdout: data.stdout || "", stderr: data.stderr || "", exitCode: data.exitCode ?? 0 } }
              : c,
          ),
        );
      } else {
        const err = await res.json().catch(() => ({ error: "Error al ejecutar" }));
        setCells((prev) =>
          prev.map((c) =>
            c.id === cellId
              ? { ...c, running: false, output: { stdout: "", stderr: err.error || "Error", exitCode: 1, error: err.error } }
              : c,
          ),
        );
      }
    } catch {
      setCells((prev) =>
        prev.map((c) =>
          c.id === cellId
            ? { ...c, running: false, output: { stdout: "", stderr: "Error de conexión", exitCode: 1 } }
            : c,
        ),
      );
    }
  };

  const handleSubmit = () => {
    setSubmitted(true);
    onComplete(100);
  };

  if (submitted) {
    return (
      <div className="space-y-3 rounded-xl border-2 border-emerald-500/30 bg-emerald-500/5 p-5">
        <div className="flex items-center gap-2 text-emerald-500">
          <CheckCircle2 className="h-5 w-5" />
          <span className="text-sm font-bold">Proyecto entregado</span>
        </div>
        <p className="text-xs text-muted-foreground">El monitor revisará tu entrega.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Project header */}
      <div className="rounded-xl border-2 border-blue-500/30 bg-blue-500/5 p-4">
        <div className="flex items-center gap-2 text-blue-500 mb-2">
          <Terminal className="h-5 w-5" />
          <span className="text-sm font-bold uppercase tracking-wide">Proyecto</span>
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
      </div>

      {/* Notebook cells */}
      <div className="space-y-3">
        {cells.map((cell, index) => (
          <div key={cell.id} className="rounded-xl border border-border/40 bg-background/50 overflow-hidden">
            {/* Cell header */}
            <div className="flex items-center justify-between bg-muted/30 px-3 py-1.5 border-b border-border/30">
              <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                In [{index + 1}]
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => runCell(cell.id)}
                  disabled={cell.running}
                  className="rounded p-0.5 text-muted-foreground hover:text-green-400 hover:bg-green-500/10 transition"
                  title="Ejecutar celda"
                >
                  {cell.running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <button
                  onClick={() => removeCell(cell.id)}
                  disabled={cells.length <= 1}
                  className="rounded p-0.5 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition disabled:opacity-30"
                  title="Eliminar celda"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* Code editor */}
            <div className="border-b border-border/20 relative flex flex-col w-full min-h-[90px]">
              <KokoWatermark />
              <KokoEditor
                height={`${Math.max(90, Math.min(320, cell.code.split("\n").length * 22 + 28))}px`}
                minHeight="90px"
                language={editorLanguage}
                value={cell.code}
                onChange={(value) => updateCellCode(cell.id, value || "")}
                options={{
                  glyphMargin: false,
                  folding: false,
                  lineDecorationsWidth: 8,
                  lineNumbersMinChars: 3,
                  padding: { top: 8, bottom: 8 },
                }}
              />
            </div>

            {/* Cell output */}
            {cell.output && (
              <div className="bg-black/80 px-3 py-2 font-mono text-xs">
                {cell.output.stdout && (
                  <pre className="text-green-400 whitespace-pre-wrap">{cell.output.stdout}</pre>
                )}
                {cell.output.stderr && (
                  <pre className="text-red-400 whitespace-pre-wrap">{cell.output.stderr}</pre>
                )}
                {cell.output.error && (
                  <pre className="text-red-400 whitespace-pre-wrap">{cell.output.error}</pre>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Add cell + submit */}
      <div className="flex items-center gap-2">
        <Button type="button" onClick={addCell} variant="outline" size="sm">
          <Plus className="h-3.5 w-3.5 mr-1" /> Agregar celda
        </Button>
        <div className="flex-1" />
        <Button type="button" onClick={handleSubmit} size="sm">
          Entregar proyecto
        </Button>
      </div>
    </div>
  );
}
