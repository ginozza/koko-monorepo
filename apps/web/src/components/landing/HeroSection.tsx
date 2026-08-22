import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, Play, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

const SimulatedSandbox = () => {
  const [outputStep, setOutputStep] = useState(0);

  useEffect(() => {
    const sequence = [
      { delay: 1000, step: 1 }, // Show command
      { delay: 800, step: 2 }, // Show result line 1
      { delay: 400, step: 3 }, // Show result line 2
      { delay: 2000, step: 0 }, // Reset
    ];
    let timeout: NodeJS.Timeout;
    
    const runSequence = (index: number) => {
      const current = sequence[index];
      timeout = setTimeout(() => {
        setOutputStep(current.step);
        runSequence((index + 1) % sequence.length);
      }, current.delay);
    };

    runSequence(0);
    return () => clearTimeout(timeout);
  }, []);

  return (
    <div className="w-full max-w-lg flex flex-col gap-2 rounded-xl shadow-2xl p-2 bg-white/5 backdrop-blur-sm border border-cream-border">
      
      {/* Editor Mock */}
      <div className="overflow-hidden rounded-md border border-[#2a2a2a] bg-[#1e1e1e] relative min-h-[220px] text-sm font-mono p-4 shadow-inner">
        <div className="flex gap-4">
          <div className="text-[#858585] text-right select-none flex flex-col">
            <span>1</span><span>2</span><span>3</span><span>4</span><span>5</span><span>6</span><span>7</span><span>8</span>
          </div>
          <div className="flex flex-col text-[#d4d4d4]">
            <span><span className="text-[#569cd6]">#include</span> <span className="text-[#ce9178]">&lt;stdio.h&gt;</span></span>
            <span><span className="text-[#569cd6]">#include</span> <span className="text-[#ce9178]">&lt;stdlib.h&gt;</span></span>
            <span className="h-5"></span>
            <span><span className="text-[#569cd6]">int</span> <span className="text-[#dcdcaa]">main</span>() {"{"}</span>
            <span className="pl-4"><span className="text-[#569cd6]">int</span> *ptr = (<span className="text-[#569cd6]">int</span>*)<span className="text-[#dcdcaa]">malloc</span>(<span className="text-[#b5cea8]">sizeof</span>(<span className="text-[#569cd6]">int</span>));</span>
            <span className="pl-4"><span className="text-[#c586c0]">if</span> (ptr != <span className="text-[#569cd6]">NULL</span>) {"{"}</span>
            <span className="pl-8"><span className="text-[#dcdcaa]">printf</span>(<span className="text-[#ce9178]">"Memoria asignada exitosamente.\\n"</span>);</span>
            <span className="pl-4">{"}"}</span>
            <span className="pl-4"><span className="text-[#c586c0]">return</span> <span className="text-[#b5cea8]">0</span>;</span>
            <span>{"}"}</span>
          </div>
        </div>
      </div>

      {/* Terminal Mock (1:1 with CourseWorkspace) */}
      <div className="shrink-0 rounded-md border border-[#111] bg-[#0c0c0c] overflow-hidden">
        <div className="flex items-center justify-between bg-[#141414] px-3 py-1.5 border-b border-[#1a1a1a]">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#ff5f56]"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-[#ffbd2e]"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-[#27ca40]"></span>
            </span>
            <span className="text-[11px] text-[#888] font-mono ml-2">main.c — terminal</span>
          </div>
          <div className="flex items-center gap-1">
            <button type="button" className="p-1 rounded text-[#4e9a06] hover:bg-[#1a1a1a] transition" title="Ejecutar">
              <Play size={14} />
            </button>
            <button type="button" className="p-1 rounded text-[#cc0000] hover:bg-[#1a1a1a] transition" title="Limpiar">
              <Trash2 size={14} />
            </button>
          </div>
        </div>
        
        <div className="p-3 font-mono text-xs min-h-[100px] overflow-y-auto leading-relaxed">
          {outputStep >= 1 && (
            <div>
              <span><span className="text-[#4e9a06]">koko@academy</span><span className="text-[#c0c0c0]">:</span><span className="text-[#4e9a06]/70">~</span><span className="text-[#c0c0c0]">$ </span></span>
              <span className="text-[#c0c0c0]">gcc main.c -o main && ./main</span>
            </div>
          )}
          {outputStep >= 2 && <div className="text-white mt-1">Memoria asignada exitosamente.</div>}
          {outputStep >= 3 && <div className="text-white">Proceso completado en 0.04ms</div>}
          <div className="mt-1">
            <span><span className="text-[#4e9a06]">koko@academy</span><span className="text-[#c0c0c0]">:</span><span className="text-[#4e9a06]/70">~</span><span className="text-[#c0c0c0]">$ </span></span>
            <span className="animate-pulse text-[#c0c0c0]">_</span>
          </div>
        </div>
      </div>
      
    </div>
  );
}

const HeroSection = () => {
  const [entered, setEntered] = useState(false);
  useEffect(() => setEntered(true), []);

  return (
    <section className="relative flex min-h-[95vh] items-center overflow-hidden bg-ivory pb-20 pt-32">
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute left-[5%] top-1/4 h-[500px] w-[500px] rounded-[40%] bg-terracotta/10 blur-[100px]" />
        <div className="absolute right-[5%] top-1/2 h-[600px] w-[600px] rounded-[50%] bg-[#d2cdb8]/40 blur-[100px]" />
      </div>

      <div className="container relative mx-auto px-4 md:px-8">
        <div className="grid gap-16 lg:grid-cols-2 lg:gap-12 items-center">
          
          <div
            className="max-w-2xl"
            style={{
              opacity: entered ? 1 : 0,
              transform: entered ? "translateY(0)" : "translateY(20px)",
              transition: "all 800ms cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          >
            <h1 className="mb-6 text-5xl font-serif font-bold leading-[1.05] tracking-tight text-foreground md:text-6xl lg:text-[72px]">
              Deja de ser un espectador.<br/>
              <span className="text-terracotta italic">Escribe código.</span>
            </h1>
            
            <p className="mb-8 text-xl text-warm-gray leading-relaxed max-w-[500px]">
              Ciencias de la computación con rigor universitario. Domina Compiladores, SO e Inteligencia Artificial en servidores aislados reales.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4">
              <Button asChild size="lg" className="bg-terracotta text-white hover:bg-terracotta/90 gap-2 shadow-lg transition-all px-8 h-14 text-base font-bold rounded-xl">
                <Link to="/register">
                  Comienza ahora gratis
                  <ArrowRight className="h-5 w-5" />
                </Link>
              </Button>
              <Button asChild size="lg" className="bg-white text-foreground border-2 border-cream-border hover:bg-parchment hover:border-terracotta/30 h-14 text-base rounded-xl font-bold shadow-sm transition-all">
                <a href="#rutas">Ver rutas de aprendizaje</a>
              </Button>
            </div>
          </div>

          <div
            className="flex justify-center lg:justify-end"
            style={{
              opacity: entered ? 1 : 0,
              transform: entered ? "translateY(0)" : "translateY(40px)",
              transition: "all 1000ms cubic-bezier(0.16, 1, 0.3, 1) 200ms",
            }}
          >
            <SimulatedSandbox />
          </div>

        </div>
      </div>
    </section>
  );
};

export default HeroSection;
