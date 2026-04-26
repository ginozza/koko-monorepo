import { useState } from "react";
import { Play, Pause, Square, RotateCcw, Video, Code2, MessageSquare, Users, Trophy, Flame, Zap, Medal } from "lucide-react";

const BrowserFrame = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="rounded-lg border border-border/50 bg-card/30 shadow-xl shadow-primary/5 overflow-hidden">
    <div className="flex items-center gap-2 border-b border-border/50 px-4 py-2.5">
      <div className="h-2.5 w-2.5 rounded-full bg-destructive/50" />
      <div className="h-2.5 w-2.5 rounded-full bg-yellow-500/50" />
      <div className="h-2.5 w-2.5 rounded-full bg-success/50" />
      <span className="ml-2 font-mono text-[11px] text-muted-foreground">{title}</span>
    </div>
    <div className="p-1">{children}</div>
  </div>
);

const MiniRetroAvatar = ({ colors, seed, className }: { colors: string[]; seed: number; className?: string }) => {
  const patterns: number[][][] = [
    [[0,1,1,1,0],[1,0,1,0,1],[1,1,1,1,1],[1,0,0,0,1],[0,1,0,1,0]],
    [[1,1,1,1,1],[1,0,0,0,1],[1,0,1,0,1],[1,0,0,0,1],[0,1,1,1,0]],
    [[0,1,0,1,0],[1,1,1,1,1],[1,0,1,0,1],[0,1,1,1,0],[0,0,1,0,0]],
    [[0,0,1,0,0],[0,1,1,1,0],[1,0,1,0,1],[1,1,0,1,1],[0,1,1,1,0]],
  ];

  const pattern = patterns[seed % patterns.length];
  return (
    <svg viewBox="0 0 5 5" className={className || "h-7 w-7 rounded"} style={{ imageRendering: "pixelated" }}>
      <rect width="5" height="5" fill={colors[0]} />
      {pattern.map((row, y) =>
        row.map((cell, x) =>
          cell ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={colors[1]} /> : null
        )
      )}
    </svg>
  );
};

const VideoPreview = () => (
  <BrowserFrame title="Curso en video — Compiladores">
    <div className="flex gap-1">
      {/* Player */}
      <div className="flex-1">
        <div className="relative aspect-video rounded bg-background/80 flex items-center justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/20 text-primary">
            <Play className="h-5 w-5 ml-0.5" />
          </div>
          <div className="absolute bottom-2 left-2 right-2">
            <div className="h-1 rounded-full bg-muted">
              <div className="h-1 w-2/5 rounded-full bg-primary" />
            </div>
            <p className="mt-1.5 font-mono text-[10px] text-muted-foreground">Módulo 3 — Análisis sintáctico descendente</p>
          </div>
        </div>
      </div>
      {/* Playlist sidebar */}
      <div className="hidden md:block w-44 rounded bg-background/60 p-2 space-y-1.5">
        {["Gramáticas libres de contexto", "Derivaciones y árboles", "Parser LL(1)", "Conjuntos FIRST/FOLLOW", "Implementación en C"].map((item, i) => (
          <div key={i} className={`rounded px-2 py-1.5 text-[10px] ${i === 2 ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted/30"}`}>
            <span className="font-mono mr-1 text-muted-foreground/50">{i + 1}.</span>
            {item}
          </div>
        ))}
      </div>
    </div>
  </BrowserFrame>
);

const MentoringPreview = () => (
  <BrowserFrame title="Monitoría en vivo — Sistemas Operativos">
    <div className="flex gap-1">
      <div className="flex-1 space-y-1">
        {/* Main screen */}
        <div className="aspect-video rounded bg-background/80 flex items-center justify-center">
          <div className="text-center">
            <Users className="h-8 w-8 text-muted-foreground/40 mx-auto mb-1" />
            <p className="font-mono text-[10px] text-muted-foreground/60">Pantalla compartida del instructor</p>
          </div>
        </div>
        {/* Participant cameras */}
        <div className="flex gap-1">
          <div className="h-14 flex-1 rounded bg-background/60 flex items-center justify-center">
            <div className="text-center">
              <Video className="h-3.5 w-3.5 text-primary/50 mx-auto" />
              <p className="font-mono text-[8px] text-muted-foreground/50 mt-0.5">Instructor</p>
            </div>
          </div>
          <div className="h-14 flex-1 rounded bg-background/60 flex items-center justify-center">
            <div className="text-center">
              <Video className="h-3.5 w-3.5 text-muted-foreground/30 mx-auto" />
              <p className="font-mono text-[8px] text-muted-foreground/50 mt-0.5">Tú</p>
            </div>
          </div>
        </div>
      </div>
      {/* Chat */}
      <div className="hidden md:flex w-36 rounded bg-background/60 flex-col p-2">
        <div className="mb-1 font-mono text-[9px] text-muted-foreground/50 flex items-center gap-1">
          <MessageSquare className="h-3 w-3" /> Chat
        </div>
        <div className="flex-1 space-y-1.5 overflow-hidden">
          <div className="rounded bg-muted/20 px-2 py-1 text-[9px] text-muted-foreground">
            <span className="text-primary/70">Prof:</span> Revisen el diagrama de estados
          </div>
          <div className="rounded bg-muted/20 px-2 py-1 text-[9px] text-muted-foreground">
            <span className="text-success/70">Ana:</span> ¿Eso aplica para semáforos?
          </div>
        </div>
      </div>
    </div>
  </BrowserFrame>
);

const CodeEditorPreview = () => (
  <BrowserFrame title="Editor de práctica — reto de análisis léxico">
    <div className="grid gap-1.5 lg:grid-cols-[0.95fr_1.05fr]">
      {/* Theory */}
      <div className="rounded bg-background/70 p-3">
        <div className="rounded border border-border/40 bg-background/60 p-3 font-mono text-[9px] text-muted-foreground leading-relaxed">
          <p className="text-foreground/90 font-bold">Análisis léxico: especificación formal</p>
          <p>
            En teoría de lenguajes formales, el análisis léxico constituye la primera fase de un compilador y transforma una cadena de entrada,
            definida sobre un alfabeto finito, en una secuencia estructurada de tokens. Este proceso es implementado por un
            <strong> lexer/scanner</strong>, cuyo comportamiento puede modelarse mediante <strong>autómatas finitos deterministas (AFD)</strong>
            y reglas de prioridad para resolver ambigüedades de lexemas.
          </p>
          <p className="mt-2">
            Bajo este marco, el contrato de entrada y salida exige que la entrada sea una cadena con identificadores, constantes numéricas y operadores del lenguaje objetivo, mientras que la salida sea una secuencia ordenada de tokens en formato <strong>TYPE:VALUE</strong>; por lo tanto, no se admite pérdida de información relevante ni reordenación de elementos durante la tokenización, ya que eso comprometería la fase sintáctica posterior.
          </p>
          <p className="mt-2">
            Desde el punto de vista de validez, la implementación debe garantizar precisión al clasificar <strong>ID</strong>, <strong>INT</strong> y <strong>OP</strong>, rechazo explícito de símbolos fuera del alfabeto permitido y determinismo estricto, es decir, misma entrada y misma salida sin dependencia de estado externo no controlado; para reforzar el fundamento teórico puedes consultar <a className="text-blue-400 underline underline-offset-2" href="https://es.wikipedia.org/wiki/An%C3%A1lisis_l%C3%A9xico" target="_blank" rel="noreferrer">análisis léxico</a>, <a className="text-blue-400 underline underline-offset-2" href="https://es.wikipedia.org/wiki/Aut%C3%B3mata_finito_determinista" target="_blank" rel="noreferrer">autómata finito determinista</a> y <a className="text-blue-400 underline underline-offset-2" href="https://en.wikipedia.org/wiki/Compilers:_Principles,_Techniques,_and_Tools" target="_blank" rel="noreferrer">Dragon Book</a> como referencia académica principal.
          </p>
          <p className="mt-2">
            En un caso canónico, la entrada <strong>x = 42 + y</strong> debe producir <strong>ID:x INT:42 OP:+ ID:y</strong>, y en términos de arquitectura conviene separar scanner, normalización de lexemas y serialización final para mejorar trazabilidad, verificabilidad y auditoría técnica durante el proceso de evaluación.
          </p>
        </div>
      </div>

      {/* Editor + controls + execution */}
      <div className="space-y-1.5">
        {/* Simulated tabs bar */}
        <div className="flex items-center bg-background/95 rounded-t-md border-b border-border/30 px-3 py-1.5 gap-2">
          <div className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-green-400/80" />
            <span className="w-2 h-2 rounded-full bg-yellow-300/80" />
            <span className="w-2 h-2 rounded-full bg-red-400/80" />
          </div>
          <span className="ml-3 font-mono text-[10px] text-muted-foreground/80">main.rs</span>
        </div>
        <div className="rounded-b-md border border-border/40 bg-[#181c24] p-0 overflow-hidden shadow-lg">
          {/* Editor lines with line numbers and syntax highlighting */}
          <div className="flex font-mono text-[11px] leading-relaxed min-h-[120px]">
            <div className="select-none bg-[#23272f] text-[#6c7680] py-3 px-2 text-right text-[10px] border-r border-border/20">
              {[1,2,3,4,5,6,7,8,9,10].map(n => <div key={n}>{n}</div>)}
            </div>
            <div className="flex-1 bg-transparent py-3 px-4 text-[11px] whitespace-pre text-left text-[#e6e6e6]">
              <span className="text-[#c792ea] font-bold">fn</span> <span className="text-[#82aaff] font-bold">scan</span>(src: &str) -&gt; Vec&lt;Token&gt; {'{'}
              <br />
              <span className="text-[#89ddff]">  let</span> <span className="text-[#ffcb6b]">mut</span> <span className="text-[#e6e6e6]">out = vec![];</span>
              <br />
              <span className="text-[#89ddff]">  for</span> <span className="text-[#e6e6e6]">c</span> <span className="text-[#ffcb6b]">in</span> <span className="text-[#e6e6e6]">src.chars() {'{'}</span>
              <br />
              <span className="text-[#89ddff]">    if</span> <span className="text-[#e6e6e6]">c</span>.<span className="text-[#82aaff]">is_ascii_alphabetic</span>() {'{'} <span className="text-[#e6e6e6]">out</span>.<span className="text-[#82aaff]">push</span>(<span className="text-[#c792ea]">Token</span>::<span className="text-[#c792ea]">Id</span>(<span className="text-[#e6e6e6]">c</span>)) {'}'}
              <br />
              <span className="text-[#89ddff]">    else if</span> <span className="text-[#e6e6e6]">c</span>.<span className="text-[#82aaff]">is_ascii_digit</span>() {'{'} <span className="text-[#e6e6e6]">out</span>.<span className="text-[#82aaff]">push</span>(<span className="text-[#c792ea]">Token</span>::<span className="text-[#c792ea]">Int</span>(<span className="text-[#e6e6e6]">c</span>)) {'}'}
              <br />
              <span className="text-[#89ddff]">    else if</span> <span className="text-[#e6e6e6]">c == '+'</span> {'{'} <span className="text-[#e6e6e6]">out</span>.<span className="text-[#82aaff]">push</span>(<span className="text-[#c792ea]">Token</span>::<span className="text-[#c792ea]">Plus</span>) {'}'}
              <br />
              <span className="text-[#e6e6e6]">  {'}'}</span>
              <br />
              <span className="text-[#e6e6e6]">  out</span>
              <br />
              <span className="text-[#e6e6e6]">{'}'}</span>
            </div>
          </div>
          {/* Editor controls */}
          <div className="flex items-center gap-2 px-4 py-2 border-t border-border/20 bg-[#23272f]">
            <button aria-label="Correr" title="Correr" className="inline-flex items-center rounded border border-success/40 bg-success/10 p-1.5 text-[10px] text-success hover:bg-success/20 transition">
              <Play className="h-3 w-3" />
            </button>
            <button aria-label="Pausar" title="Pausar" className="inline-flex items-center rounded border border-yellow-500/40 bg-yellow-500/10 p-1.5 text-[10px] text-yellow-300 hover:bg-yellow-500/20 transition">
              <Pause className="h-3 w-3" />
            </button>
            <button aria-label="Detener" title="Detener" className="inline-flex items-center rounded border border-destructive/40 bg-destructive/10 p-1.5 text-[10px] text-destructive hover:bg-destructive/20 transition">
              <Square className="h-3 w-3" />
            </button>
            <button aria-label="Reset" title="Reset" className="inline-flex items-center rounded border border-primary/40 bg-primary/10 p-1.5 text-[10px] text-primary hover:bg-primary/20 transition">
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>

        <div className="grid gap-1 md:grid-cols-2">
          {/* Console output */}
          <div className="rounded bg-[#181c24] border border-border/30 p-2 font-mono text-[10px] min-h-[90px]">
            <div className="mb-1 flex items-center gap-1 text-[#6c7680]">
              <Code2 className="h-3 w-3" /> Consola de ejecución
            </div>
            <div className="animate-pulse text-[#82aaff]">Compilando...</div>
            <div className="text-[#c3e88d]">✓ Test 1 passed</div>
            <div className="text-[#c3e88d]">✓ Test 2 passed</div>
            <div className="text-[#c3e88d]">✓ Test 3 passed</div>
            <div className="text-[#ffcb6b] font-bold">Score final: 100/100 · XP +70</div>
          </div>
          {/* Output diff */}
          <div className="rounded bg-[#181c24] border border-border/30 p-2 font-mono text-[10px] min-h-[90px]">
            <div className="mb-1 text-[#6c7680]">Output esperado vs actual</div>
            <div className="text-[#6c7680]">Esperado: <span className="text-[#c3e88d]">ID:x INT:42 OP:+ ID:y</span></div>
            <div className="text-[#c3e88d]">Actual: ID:x INT:42 OP:+ ID:y</div>
            <div className="mt-1 text-[#6c7680]">Tiempo: 12ms · Memoria: 14MB · CPU: 3%</div>
          </div>
        </div>
      </div>
    </div>
  </BrowserFrame>
);

const GamificationPreview = () => {
  const [skillHint, setSkillHint] = useState<null | { name: string; percent: number; x: number; y: number }>(null);

  const skillVertices = [
    { name: "Compiladores", percent: 86, x: 50, y: 8 },
    { name: "SO", percent: 72, x: 86, y: 28 },
    { name: "IA", percent: 44, x: 86, y: 72 },
    { name: "Teoria", percent: 68, x: 50, y: 92 },
    { name: "Codigo", percent: 81, x: 14, y: 72 },
    { name: "Proyectos", percent: 59, x: 14, y: 28 },
  ];

  const handleHexMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;

    let nearest = { distance: Number.MAX_VALUE, skill: skillVertices[0] };
    for (const skill of skillVertices) {
      const dx = x - skill.x;
      const dy = y - skill.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < nearest.distance) {
        nearest = { distance, skill };
      }
    }

    if (nearest.distance <= 16) {
      setSkillHint({
        name: nearest.skill.name,
        percent: nearest.skill.percent,
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
      return;
    }

    setSkillHint(null);
  };

  return (
    <BrowserFrame title="Perfil de progreso — Ruta de Compiladores">
      <div className="grid gap-1.5 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-1.5">
          {/* Profile card */}
          <div className="rounded bg-background/70 p-3">
            <div className="flex items-center gap-2">
              <MiniRetroAvatar colors={["hsl(220,70%,15%)", "hsl(220,70%,55%)"]} seed={2} />
              <div>
                <p className="text-[10px] font-semibold text-foreground/85">foo · Nivel 12</p>
                <p className="font-mono text-[9px] text-muted-foreground/70">Ruta activa: Compiladores</p>
              </div>
            </div>
            <div className="mt-2 space-y-2 text-[9px] text-muted-foreground">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1"><Zap className="h-3 w-3 text-primary" /> XP global</span>
                <span className="font-mono text-foreground">8,420</span>
              </div>
              <div className="h-1 rounded-full bg-muted">
                <div className="h-1 w-3/4 rounded-full bg-primary" />
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1"><Flame className="h-3 w-3 text-amber-400" /> Racha</span>
                <span className="font-mono text-foreground">17 dias</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1"><Trophy className="h-3 w-3 text-yellow-400" /> Ranking semanal</span>
                <span className="font-mono text-foreground">#4</span>
              </div>
            </div>
          </div>

          {/* Talent hexagon */}
          <div className="rounded bg-background/60 p-3">
            <p className="mb-2 text-[10px] font-semibold text-foreground/80">Arbol de talentos</p>
            <div
              className="relative mx-auto h-44 w-full max-w-[260px]"
              onMouseMove={handleHexMove}
              onMouseLeave={() => setSkillHint(null)}
            >
              <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid meet">
                <polygon points="50,8 86,28 86,72 50,92 14,72 14,28" fill="none" stroke="hsl(var(--muted-foreground))" strokeOpacity="0.35" strokeWidth="1.2" />
                <polygon points="50,18 76,32 68,60 52,78 30,66 22,36" fill="hsl(var(--primary))" fillOpacity="0.22" stroke="hsl(var(--primary))" strokeOpacity="0.85" strokeWidth="1.4" />

                <line x1="50" y1="8" x2="50" y2="92" stroke="hsl(var(--muted-foreground))" strokeOpacity="0.2" strokeWidth="0.8" />
                <line x1="14" y1="28" x2="86" y2="72" stroke="hsl(var(--muted-foreground))" strokeOpacity="0.2" strokeWidth="0.8" />
                <line x1="86" y1="28" x2="14" y2="72" stroke="hsl(var(--muted-foreground))" strokeOpacity="0.2" strokeWidth="0.8" />
              </svg>
              <div className="absolute left-1/2 top-[5%] -translate-x-1/2 text-[8px] font-semibold text-primary">Compiladores</div>
              <div className="absolute right-[8%] top-[22%] text-[8px] font-semibold text-primary/90">SO</div>
              <div className="absolute right-[8%] top-[66%] text-[8px] font-semibold text-primary/75">IA</div>
              <div className="absolute left-1/2 top-[84%] -translate-x-1/2 text-[8px] font-semibold text-primary/85">Teoria</div>
              <div className="absolute left-[8%] top-[66%] text-[8px] font-semibold text-primary/85">Codigo</div>
              <div className="absolute left-[8%] top-[22%] text-[8px] font-semibold text-primary/70">Proyectos</div>
              {skillHint ? (
                <div
                  className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded border border-primary/40 bg-background/95 px-2 py-1 text-[9px] font-semibold text-primary"
                  style={{ left: `${skillHint.x}px`, top: `${skillHint.y}px` }}
                >
                  {skillHint.name}: {skillHint.percent}%
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Podium ranking */}
        <div className="rounded bg-background/60 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-[10px] font-semibold text-foreground/85">Ranking semanal</p>
            <span className="inline-flex items-center gap-1 text-[9px] text-amber-300"><Medal className="h-3 w-3" /> Competitivo</span>
          </div>
          <div className="rounded border border-border/30 bg-background/55 px-2 py-3">
            <div className="mx-auto flex max-w-[290px] items-end justify-center gap-3">
              {[
                { pos: 2, name: "carlos_dev", xp: "2,040 XP", colors: ["hsl(220,70%,15%)", "hsl(220,70%,55%)"], seed: 0, step: "h-14", medal: "bg-slate-300/80 text-slate-900" },
                { pos: 1, name: "maria_os", xp: "2,150 XP", colors: ["hsl(260,50%,15%)", "hsl(260,50%,55%)"], seed: 1, step: "h-20", medal: "bg-amber-300 text-amber-950" },
                { pos: 3, name: "andres_ai", xp: "1,980 XP", colors: ["hsl(150,60%,12%)", "hsl(150,60%,45%)"], seed: 2, step: "h-11", medal: "bg-amber-700/80 text-amber-100" },
              ].map((row) => (
                <div key={row.name} className="relative flex w-24 flex-col items-center">
                  <div className="relative mb-1">
                    <MiniRetroAvatar colors={row.colors} seed={row.seed} className="h-9 w-9 rounded" />
                    <span className={`absolute -right-2 -top-2 inline-flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold ${row.medal}`}>
                      {row.pos}
                    </span>
                  </div>
                  <div className={`w-full ${row.step} rounded-t-md border border-border/40 bg-background/85 px-1 py-1 text-center`}>
                    <p className="truncate text-[8px] font-semibold text-foreground/85">{row.name}</p>
                    <p className="font-mono text-[8px] text-primary/90">{row.xp}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-3 space-y-1">
              {[
                { pos: 4, name: "juan_comp", xp: "1,760 XP", colors: ["hsl(20,70%,16%)", "hsl(20,70%,55%)"], seed: 3 },
                { pos: 5, name: "lucia_sys", xp: "1,710 XP", colors: ["hsl(30,70%,15%)", "hsl(30,70%,55%)"], seed: 1 },
              ].map((row) => (
                <div key={row.name} className="flex items-center gap-2 rounded border border-border/30 bg-background/60 px-2 py-1 text-[9px]">
                  <span className="w-5 text-center font-mono text-muted-foreground">#{row.pos}</span>
                  <MiniRetroAvatar colors={row.colors} seed={row.seed} />
                  <span className="flex-1 text-foreground/85">{row.name}</span>
                  <span className="font-mono text-primary/90">{row.xp}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </BrowserFrame>
  );
};

const PlatformPreviewSection = () => {
  return (
    <section className="border-t border-border/30 bg-accent/30 py-24">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-3xl font-bold text-foreground">La plataforma por dentro</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Videos, mentorías en vivo y un editor de código integrado. Todo lo que necesitas para aprender en serio.
          </p>
        </div>

        <div className="space-y-12">
          <div>
            <div className="mb-4 flex items-center gap-3">
              <h3 className="text-sm font-semibold text-primary uppercase tracking-wider">Editor y práctica</h3>
              <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                Incluido en cualquier plan
              </span>
            </div>
            <CodeEditorPreview />
          </div>
          <div>
            <div className="mb-4 flex items-center gap-3">
              <h3 className="text-sm font-semibold text-primary uppercase tracking-wider">Gamificación y progreso</h3>
              <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                Incluido en cualquier plan
              </span>
            </div>
            <GamificationPreview />
          </div>
          <div>
            <div className="mb-4 flex items-center gap-3">
              <h3 className="text-sm font-semibold text-primary uppercase tracking-wider">Cursos en video</h3>
              <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                Incluido en cualquier plan
              </span>
            </div>
            <VideoPreview />
          </div>
          <div>
            <div className="mb-4 flex items-center gap-3">
              <h3 className="text-sm font-semibold text-primary uppercase tracking-wider">Mentorías en vivo</h3>
              <span className="rounded-full border border-primary/40 bg-primary/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                Incluido en cualquier plan
              </span>
            </div>
            <MentoringPreview />
          </div>
        </div>
      </div>
    </section>
  );
};

export default PlatformPreviewSection;
