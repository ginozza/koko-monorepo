import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, FileText, Play, Terminal as TerminalIcon, PanelLeftClose, PanelLeft } from "lucide-react";
import Editor from "@monaco-editor/react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { Button } from "@/components/ui/button";
import { LabPrompt } from "@/components/lab/LabPrompt";
import { csrfHeaders } from "@/lib/csrf";
import { formatLabDifficulty, formatLabTopic } from "@/components/lab/labPresentation";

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
    if (!xtermRef.current || isRunning) return;
    const term = xtermRef.current;

    setIsRunning(true);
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
  }, [code, id, isRunning]);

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
        <Button
          onClick={handleRun}
          disabled={isRunning}
          size="sm"
          className="bg-emerald-600 hover:bg-emerald-700 text-white border-0 h-8"
        >
          <Play className="w-3.5 h-3.5 mr-1.5" />
          {isRunning ? "Ejecutando..." : "Ejecutar"}
        </Button>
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
              <h2 className="text-lg text-white font-semibold mb-3">{challenge.title}</h2>
              <LabPrompt prompt={challenge.prompt} tone="inverse" />
            </div>
          </div>
        )}

        {/* Right Panel: Editor & Terminal */}
        <div className="flex-1 flex flex-col overflow-hidden">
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
            <div className="flex-1">
              <Editor
                height="100%"
                language={selectedInputFile ? "plaintext" : "c"}
                theme="vs-dark"
                value={selectedInputFile?.content ?? code}
                onChange={selectedInputFile ? undefined : (v) => setCode(v || "")}
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  fontFamily: "'Cascadia Code', 'Fira Code', monospace",
                  scrollBeyondLastLine: false,
                  automaticLayout: true,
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
