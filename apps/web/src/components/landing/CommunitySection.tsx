import { Button } from "@/components/ui/button";
import { CheckCircle2, Image as ImageIcon, MessageSquare, Shield } from "lucide-react";

// Retro pixel-art avatars as inline SVGs
const RetroAvatar = ({ colors, seed }: { colors: string[]; seed: number }) => {
  // Simple 5x5 symmetric pixel pattern
  const patterns: number[][][] = [
    [[0,1,1,1,0],[1,0,1,0,1],[1,1,1,1,1],[1,0,0,0,1],[0,1,0,1,0]],
    [[1,1,1,1,1],[1,0,0,0,1],[1,0,1,0,1],[1,0,0,0,1],[0,1,1,1,0]],
    [[0,1,0,1,0],[1,1,1,1,1],[1,0,1,0,1],[0,1,1,1,0],[0,0,1,0,0]],
    [[0,0,1,0,0],[0,1,1,1,0],[1,0,1,0,1],[1,1,0,1,1],[0,1,1,1,0]],
    [[1,0,1,0,1],[0,1,0,1,0],[1,1,1,1,1],[0,1,0,1,0],[1,0,0,0,1]],
  ];
  const pattern = patterns[seed % patterns.length];
  const bg = colors[0];
  const fg = colors[1];

  return (
    <svg viewBox="0 0 5 5" className="h-8 w-8 rounded" style={{ imageRendering: "pixelated" }}>
      <rect width="5" height="5" fill={bg} />
      {pattern.map((row, y) =>
        row.map((cell, x) =>
          cell ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={fg} /> : null
        )
      )}
    </svg>
  );
};

const messages = [
  {
    user: "carlos_dev",
    colors: ["hsl(220,70%,15%)", "hsl(220,70%,55%)"],
    seed: 0,
    text: "Alguien más tuvo problemas con el cálculo de FOLLOW? Mi parser LL(1) no reconoce las expresiones con paréntesis.",
    time: "14:32",
  },
  {
    user: "maria_os",
    colors: ["hsl(260,50%,15%)", "hsl(260,50%,55%)"],
    seed: 1,
    text: "Sí, revisa que estés incluyendo ε en el FIRST del no-terminal. Eso cambia el FOLLOW del padre.",
    time: "14:35",
    verified: true,
  },
  {
    user: "andres_ai",
    colors: ["hsl(150,60%,12%)", "hsl(150,60%,45%)"],
    seed: 2,
    text: "Acabo de terminar el proyecto de redes neuronales 🔥 backpropagation desde cero en C. Sin frameworks.",
    time: "14:41",
  },
  {
    user: "lucia_sys",
    colors: ["hsl(30,70%,15%)", "hsl(30,70%,55%)"],
    seed: 3,
    text: "¿Alguien tiene consejos para el examen de scheduling? Round Robin vs MLFQ me confunde todavía.",
    time: "14:44",
    attachment: {
      title: "apuntes_scheduling.jpg",
      subtitle: "Mockup de adjunto · 1.2 MB",
    },
  },
  {
    user: "monitor_so",
    colors: ["hsl(145,55%,14%)", "hsl(145,55%,50%)"],
    seed: 4,
    text: "@lucia_sys enfócate en el objetivo de cada política: Round Robin mejora equidad con quantum fijo, mientras MLFQ prioriza respuestas cortas y adapta prioridad por comportamiento. Te dejo una regla rápida: RR para carga homogénea; MLFQ para mezcla interactivo + batch.",
    time: "14:46",
    monitor: true,
  },
  {
    user: "carlos_dev",
    colors: ["hsl(220,70%,15%)", "hsl(220,70%,55%)"],
    seed: 0,
    text: "@maria_os funcionó, era exactamente eso. ¡Gracias! Ya pasa todos los tests.",
    time: "14:48",
  },
];

const CommunitySection = () => {
  return (
    <section className="py-24">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-3xl font-bold text-foreground">Una comunidad que aprende junta</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Resuelve dudas, comparte logros y colabora con otros estudiantes que entienden lo que estudias.
          </p>
        </div>

        <div className="mx-auto max-w-2xl rounded-lg border border-border/50 bg-card/30 overflow-hidden">
          {/* Chat header */}
          <div className="flex items-center gap-2 border-b border-border/50 px-5 py-3">
            <MessageSquare className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-foreground">general</span>
            <span className="ml-auto text-xs text-muted-foreground">23 en línea</span>
            <span className="h-2 w-2 rounded-full bg-success animate-pulse" />
          </div>

          {/* Messages */}
          <div className="space-y-0 divide-y divide-border/20 px-5">
            {messages.map((msg, i) => (
              <div key={i} className="flex gap-3 py-3.5">
                <RetroAvatar colors={msg.colors} seed={msg.seed} />
                <div className="flex-1 min-w-0">
                  <div className="mb-0.5 flex items-center gap-2">
                    <span className="text-sm font-semibold text-foreground">{msg.user}</span>
                    {msg.monitor ? (
                      <span className="inline-flex items-center gap-1 rounded border border-sky-400/50 bg-sky-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-300">
                        <Shield className="h-3 w-3" />
                        Monitor
                      </span>
                    ) : msg.verified ? (
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-400/50 bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Verificado por un monitor
                      </span>
                    ) : null}
                    <span className="font-mono text-[10px] text-muted-foreground/50">{msg.time}</span>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{msg.text}</p>
                    {msg.attachment && (
                      <div className="mt-2 max-w-[240px] rounded border border-border/40 bg-background/60 p-1.5">
                        <div className="flex h-20 items-center justify-center rounded bg-gradient-to-br from-slate-800/80 via-slate-700/60 to-slate-900/80 text-muted-foreground/70">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2 text-[9px]">
                          <span className="truncate text-foreground/80">{msg.attachment.title}</span>
                          <span className="text-muted-foreground/60">{msg.attachment.subtitle}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Input bar */}
          <div className="border-t border-border/50 px-5 py-3">
            <div className="flex items-center gap-3 rounded-md border border-border/30 bg-background/50 px-3 py-2">
              <span className="text-sm text-muted-foreground/40">Escribe un mensaje...</span>
            </div>
          </div>
        </div>

        <div className="mt-8 text-center">
          <Button variant="outline" className="border-primary/30 text-foreground hover:bg-primary/10 hover:text-primary">
            Únete a la comunidad
          </Button>
        </div>
      </div>
    </section>
  );
};

export default CommunitySection;
