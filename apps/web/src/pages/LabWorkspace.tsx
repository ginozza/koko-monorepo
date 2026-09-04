import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, FileText, Play, Terminal as TerminalIcon, PanelLeftClose, PanelLeft, Lightbulb, Loader2, X } from "lucide-react";
import { KokoEditor } from "@/components/common/KokoEditor";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { Button } from "@/components/ui/button";
import { LabPrompt } from "@/components/lab/LabPrompt";
import { csrfHeaders } from "@/lib/csrf";
import { formatLabDifficulty, formatLabTopic } from "@/components/lab/labPresentation";
import { stripLeadingTitle } from "@/components/courses/ActivityRenderer";
import { playSound } from "@/lib/sound";

interface LabChallenge {
  id: string;
  title: string;
  topic: string;
  difficulty: string;
  prompt: string;
  starter_code?: string;
  input_files?: LabInputFile[];
  unlocked: boolean;
}

interface LabInputFile {
  name: string;
  content: string;
  description?: string;
}

const LabWorkspace = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [challenge, setChallenge] = useState<LabChallenge | null>(null);
  const [code, setCode] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [showInstructions, setShowInstructions] = useState(true);
  const [activeFile, setActiveFile] = useState("main.c");
  const [lastOutput, setLastOutput] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [isLoadingHint, setIsLoadingHint] = useState(false);
  const [hintError, setHintError] = useState<string | null>(null);
  const termRef = useRef<HTMLDivElement>(null);
  const xtermRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);

  useEffect(() => {
    fetch("/api/lab/catalog", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => {
        const c = data.challenges?.find((x: LabChallenge) => x.id === id);
        if (c) {
          setChallenge(c);
          setCode(c.starter_code || "");
          setActiveFile("main.c");
        }
      });
  }, [id]);

  // Initialize xterm
  useEffect(() => {
    if (!termRef.current || xtermRef.current) return;

    const term = new Terminal({
      theme: {
        background: "#1e1e1e",
        foreground: "#cccccc",
        cursor: "#aeafad",
        selectionBackground: "#264f78",
      },
      fontFamily: "'Cascadia Code', 'Fira Code', 'Courier New', monospace",
      fontSize: 13,
      cursorBlink: true,
      convertEol: true,
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(termRef.current);
    fitAddon.fit();

    term.writeln("\x1b[1;35mkoko\x1b[0m\x1b[2m@lab\x1b[0m:~/workspace$ \x1b[2m# Terminal lista. Presiona ▶ Ejecutar.\x1b[0m");

    xtermRef.current = term;
    fitAddonRef.current = fitAddon;

    const handleResize = () => fitAddon.fit();
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      term.dispose();
      xtermRef.current = null;
    };
  }, [challenge]);

  const handleRun = useCallback(async () => {
    if (!xtermRef.current || isRunning || isLoadingHint) return;
    const term = xtermRef.current;

    setIsRunning(true);
    setHintError(null);
    term.writeln("");
    term.writeln("\x1b[1;35mkoko\x1b[0m\x1b[2m@lab\x1b[0m:~/workspace$ \x1b[1mvalidar main.c\x1b[0m");
    term.writeln("\x1b[33mCompilando y ejecutando las pruebas del parcial...\x1b[0m");

    try {
      const res = await fetch(`/api/lab/execute/${id}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ language: "c", code, stdin: "" }),
      });
      const data = await res.json();

      if (data.output) {
        const lines = data.output.split("\n");
        for (const line of lines) {
          term.writeln(line);
        }
      }
      if (data.stderr) {
        term.writeln("\x1b[31m" + data.stderr + "\x1b[0m");
      }

      const combined = [data.stderr, data.output].filter(Boolean).join("\n");
      setLastOutput(combined);

      const exitCode = data.exitCode ?? 0;
      if (exitCode === 0) {
        term.writeln("\x1b[32m✓ Proceso terminó con código 0\x1b[0m");
      } else {
        term.writeln(`\x1b[31m✗ Proceso terminó con código ${exitCode}\x1b[0m`);
      }
    } catch (err: unknown) {
      term.writeln("\x1b[31mError de conexión: " + (err instanceof Error ? err.message : "desconocido") + "\x1b[0m");
    } finally {
      term.writeln("");
      term.write("\x1b[1;35mkoko\x1b[0m\x1b[2m@lab\x1b[0m:~/workspace$ ");
      setIsRunning(false);
    }
  }, [code, id, isLoadingHint, isRunning]);

  const handleRequestHint = useCallback(async () => {
    if (isLoadingHint || isRunning) return;
    setIsLoadingHint(true);
    setHintError(null);

    const term = xtermRef.current;
    if (term) {
      term.writeln("");
      term.writeln("\x1b[1;35mkoko\x1b[0m\x1b[2m@lab\x1b[0m:~/workspace$ \x1b[1msolicitar pista\x1b[0m");
      term.writeln("\x1b[33mGenerando pista conceptual optimizada...\x1b[0m");
    }

    try {
      const res = await fetch(`/api/lab/hint/${id}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({
          code: code ? code.slice(0, 3000) : "",
          last_output: lastOutput ? lastOutput.slice(0, 1000) : "",
        }),
      });
      let data: any = {};
      try {
        data = await res.json();
      } catch {
        // Fallback if response body is non-JSON
      }
      if (!res.ok) {
        throw new Error(data.error || `Error ${res.status}: No se pudo obtener la pista`);
      }

      setHint(data.hint);
      playSound("sparkle");

      if (term) {
        term.writeln("\x1b[1;33m[pista]\x1b[0m \x1b[36m" + data.hint + "\x1b[0m");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al obtener la pista";
      setHintError(msg);
      if (term) {
        term.writeln("\x1b[31m✗ " + msg + "\x1b[0m");
      }
    } finally {
      if (term) {
        term.writeln("");
        term.write("\x1b[1;35mkoko\x1b[0m\x1b[2m@lab\x1b[0m:~/workspace$ ");
      }
      setIsLoadingHint(false);
    }
  }, [code, id, isLoadingHint, isRunning, lastOutput]);

  const inputFiles = challenge?.input_files ?? [];
  const selectedInputFile = inputFiles.find((file) => file.name === activeFile);

  if (!challenge) {
    return (
      <div className="min-h-screen bg-[#1e1e1e] flex items-center justify-center text-white">
        <div className="animate-pulse text-gray-400">Cargando entorno de laboratorio...</div>
      </div>
    );
  }

  if (!challenge.unlocked || !challenge.prompt) {
    return <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 bg-background px-4 text-center"><p className="text-muted-foreground">Debes desbloquear este parcial antes de abrir el entorno.</p><Button onClick={() => navigate("/lab")}>Volver a parciales</Button></div>;
  }

  return (
    <div className="h-screen bg-[#1e1e1e] text-[#cccccc] flex flex-col font-sans overflow-hidden">
      <Helmet>
        <title>Workspace | {challenge.title}</title>
      </Helmet>

      {/* Top Bar */}
      <header className="h-12 bg-[#252526] border-b border-[#333333] flex items-center justify-between px-4 shrink-0">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="text-gray-400 hover:text-white h-8">
            <ArrowLeft className="w-4 h-4 mr-1" /> Salir
          </Button>
          <div className="w-px h-5 bg-[#333]" />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowInstructions(!showInstructions)}
            className="text-gray-400 hover:text-white h-8"
          >
            {showInstructions ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeft className="w-4 h-4" />}
          </Button>
          <span className="text-sm font-semibold truncate max-w-[300px]">{challenge.title}</span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={handleRequestHint}
            disabled={isLoadingHint || isRunning}
            size="sm"
            variant="outline"
            className="border-[#8f43cb]/40 bg-[#8f43cb]/10 hover:bg-[#8f43cb]/20 text-[#c084fc] hover:text-[#e9d5ff] h-8 text-xs font-semibold gap-1.5 transition-colors disabled:opacity-50"
            title="Obtener una pista breve para orientarte"
          >
            {isLoadingHint ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Pensando...</span>
              </>
            ) : (
              <>
                <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                <span>Pista</span>
              </>
            )}
          </Button>
          <Button
            onClick={handleRun}
            disabled={isRunning || isLoadingHint}
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white border-0 h-8 disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 mr-1.5" />
            {isRunning ? "Ejecutando..." : "Ejecutar"}
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel: Instructions */}
        {showInstructions && (
          <div className="w-[380px] bg-[#252526] border-r border-[#333333] flex flex-col overflow-hidden shrink-0">
            <div className="h-9 flex items-center px-4 bg-[#2d2d2d] text-xs tracking-wider font-bold uppercase text-gray-400">
              Instrucciones
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              <div className="flex items-center gap-2 mb-3">
                <span className="px-2 py-0.5 bg-[#8f43cb]/20 text-[#c084fc] text-xs font-bold rounded uppercase">
                  {formatLabTopic(challenge.topic)}
                </span>
                <span className="px-2 py-0.5 bg-red-500/20 text-red-400 text-xs font-bold rounded uppercase">
                  {formatLabDifficulty(challenge.difficulty)}
                </span>
              </div>
              <LabPrompt
                prompt={challenge.prompt ? stripLeadingTitle(challenge.prompt, challenge.title) : ""}
                tone="inverse"
              />
            </div>
          </div>
        )}

        {/* Right Panel: Editor & Terminal */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Hint Banner */}
          {hint && (
            <div className="bg-[#2a2438] border-b border-[#8f43cb]/40 px-4 py-2.5 flex items-start justify-between gap-3 text-sm shrink-0 animate-in fade-in duration-200">
              <div className="flex items-start gap-2.5 flex-1 min-w-0">
                <Lightbulb className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <span className="font-bold text-amber-300 mr-2 text-xs uppercase tracking-wider">Pista:</span>
                  <span className="text-gray-200 leading-relaxed text-xs sm:text-sm font-medium">{hint}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHint(null)}
                className="text-gray-400 hover:text-white p-1 rounded hover:bg-white/10 transition-colors shrink-0"
                title="Ocultar pista"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {hintError && (
            <div className="bg-red-950/40 border-b border-red-500/30 px-4 py-2 flex items-center justify-between text-xs text-red-300 shrink-0">
              <span>{hintError}</span>
              <button
                type="button"
                onClick={() => setHintError(null)}
                className="text-red-400 hover:text-red-200 p-0.5 shrink-0"
                title="Cerrar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Editor */}
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="flex overflow-x-auto bg-[#2d2d2d] shrink-0">
              <button
                type="button"
                onClick={() => setActiveFile("main.c")}
                className={`px-4 py-2 text-sm transition-colors ${activeFile === "main.c" ? "border-t-2 border-[#8f43cb] bg-[#1e1e1e] text-[#e2c08d]" : "border-t-2 border-transparent text-gray-400 hover:bg-[#252526] hover:text-gray-200"}`}
              >
                main.c
              </button>
              {inputFiles.map((file) => (
                <button
                  key={file.name}
                  type="button"
                  onClick={() => setActiveFile(file.name)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm transition-colors ${activeFile === file.name ? "border-t-2 border-[#8f43cb] bg-[#1e1e1e] text-[#e2c08d]" : "border-t-2 border-transparent text-gray-400 hover:bg-[#252526] hover:text-gray-200"}`}
                >
                  <FileText className="h-3.5 w-3.5" /> {file.name}
                </button>
              ))}
            </div>
            {selectedInputFile?.description && <div className="border-b border-[#333333] bg-[#252526] px-4 py-2 text-xs text-gray-400">{selectedInputFile.description}</div>}
            <div className="flex-1 min-h-[320px] h-full flex flex-col relative overflow-hidden">
              <KokoEditor
                height="100%"
                minHeight="320px"
                language={selectedInputFile ? "plaintext" : "c"}
                value={selectedInputFile?.content ?? code}
                onChange={selectedInputFile ? undefined : (v) => setCode(v || "")}
                options={{
                  tabSize: 4,
                  renderLineHighlight: "all",
                  padding: { top: 12 },
                  readOnly: Boolean(selectedInputFile),
                }}
              />
            </div>
          </div>

          {/* Terminal */}
          <div className="h-56 border-t border-[#333333] flex flex-col shrink-0">
            <div className="flex h-9 bg-[#2d2d2d] items-center px-4 text-xs font-bold tracking-widest text-gray-400 gap-6 uppercase shrink-0">
              <span className="text-white border-b border-white pb-1 flex items-center gap-1.5">
                <TerminalIcon className="w-3 h-3" /> Terminal
              </span>
            </div>
            <div ref={termRef} className="flex-1 px-1" />
          </div>
        </div>
      </div>
    </div>
  );
};

export default LabWorkspace;
