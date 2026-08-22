import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { useEffect, useState } from "react";

const HeroSection = () => {
  const [entered, setEntered] = useState(false);
  useEffect(() => setEntered(true), []);

  return (
    <section className="relative flex min-h-[90vh] items-center overflow-hidden pt-16 bg-parchment">
      {/* Soft background glows matching brand colors */}
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute left-[10%] top-1/4 h-[400px] w-[400px] rounded-[40%] bg-purple/10 blur-3xl" />
        <div className="absolute right-[20%] top-2/3 h-[500px] w-[500px] rounded-[50%] bg-[#d2cdb8]/40 blur-3xl" />
      </div>

      <div className="container relative mx-auto px-4 md:px-8">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16 items-center">
          
          {/* Left Text Block */}
          <div
            className="max-w-2xl"
            style={{
              opacity: entered ? 1 : 0,
              transform: entered ? "translateY(0)" : "translateY(20px)",
              transition: "all 700ms cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          >
            <h1 className="mb-6 text-4xl font-serif font-medium leading-[1.1] tracking-tight text-foreground md:text-5xl lg:text-[64px]">
              Construye bases sólidas para tu carrera.
            </h1>
            <p className="mb-8 text-lg text-warm-gray leading-relaxed max-w-[480px]">
              Cursos rigurosos en Compiladores, Sistemas Operativos e Inteligencia Artificial. Estudia a tu propio ritmo, ejecuta código real y consolida tu perfil técnico en un entorno académico de verdad.
            </p>
            <Button asChild size="lg" className="bg-purple text-white hover:bg-purple/90 gap-2 shadow-lg transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] px-8 h-12">
              <Link to="/register">
                Prueba gratis ahora
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          {/* Right Image Block (Real Screenshot) */}
          <div
            className="hidden lg:block relative group"
            style={{
              opacity: entered ? 1 : 0,
              transform: entered ? "translateY(0)" : "translateY(30px)",
              transition: "all 700ms cubic-bezier(0.16, 1, 0.3, 1) 150ms",
            }}
          >
            <div className="rounded-xl border border-cream-border bg-ivory shadow-xl ring-1 ring-black/5 overflow-hidden">
              {/* Fake MacOS/Browser Header to frame the screenshot elegantly */}
              <div className="flex items-center gap-1.5 border-b border-cream-border px-4 py-3 bg-[#f0eee4]">
                <div className="h-2.5 w-2.5 rounded-full bg-red-400" />
                <div className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <div className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                <div className="ml-4 font-mono text-[10px] text-warm-gray font-medium tracking-wide">
                  workspace.kokoacademy.xyz
                </div>
              </div>
              <img 
                src="/images/screenshots/06_course_workspace.png" 
                alt="Workspace de Koko Academy con código en ejecución" 
                className="w-full h-auto object-cover object-left-top max-h-[500px]"
              />
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};

export default HeroSection;
