import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Code2, Trophy, Users } from "lucide-react";

const PlatformPreviewSection = () => {
  const { ref, isVisible } = useScrollReveal({ threshold: 0.05 });

  return (
    <section className="border-t border-cream-border bg-parchment py-24 md:py-32">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-20 md:text-center max-w-3xl md:mx-auto">
          <h2 className="mb-5 text-3xl font-serif font-medium tracking-tight text-foreground md:text-5xl">
            La plataforma por dentro
          </h2>
          <p className="text-lg leading-relaxed text-warm-gray">
            Todo lo que necesitas para dominar la teoría y escribir código de producción. Diseñada sin distracciones.
          </p>
        </div>

        <div
          ref={ref}
          className="grid gap-12"
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? "translateY(0)" : "translateY(24px)",
            transition: "all 700ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          {/* Feature 1: Editor Integrado (Full Width Horizontal Card) */}
          <div className="group relative flex flex-col md:flex-row items-center gap-10 rounded-2xl border border-cream-border bg-background p-8 lg:p-12 shadow-sm transition-all hover:shadow-md overflow-hidden">
            <div className="flex-1 space-y-6 z-10">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-terracotta/10 text-terracotta">
                <Code2 className="h-6 w-6" />
              </div>
              <h3 className="text-2xl font-bold text-foreground">
                Editor y ejecución en el navegador
              </h3>
              <p className="text-base leading-relaxed text-warm-gray max-w-md">
                Escribe, compila y ejecuta código real sin instalar nada. El sistema evalúa automáticamente tu solución contra casos de prueba ocultos y te da feedback inmediato sobre sintaxis y rendimiento.
              </p>
            </div>
            <div className="flex-1 w-full relative">
              <div className="rounded-xl border border-cream-border overflow-hidden shadow-lg transform transition-transform group-hover:scale-[1.02] duration-500">
                <img src="/images/screenshots/06_course_workspace.png" alt="Editor de código de Koko" className="w-full h-auto" />
              </div>
            </div>
          </div>

          {/* Grid 2 Columns for Feature 2 and 3 */}
          <div className="grid md:grid-cols-2 gap-8">
            {/* Feature 2 */}
            <div className="group relative flex flex-col gap-6 rounded-2xl border border-cream-border bg-background p-8 lg:p-10 shadow-sm transition-all hover:shadow-md overflow-hidden">
              <div className="space-y-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-terracotta/10 text-terracotta">
                  <Trophy className="h-5 w-5" />
                </div>
                <h3 className="text-xl font-bold text-foreground">Perfil adaptativo</h3>
                <p className="text-sm leading-relaxed text-warm-gray">
                  Tu perfil crece con cada actividad: Teoría, Código, Persistencia, Profundidad, Velocidad y Consistencia. El hexágono refleja cómo estudias.
                </p>
              </div>
              <div className="mt-auto pt-6 -mx-4 -mb-10">
                <div className="rounded-xl border border-cream-border overflow-hidden shadow-md mx-4">
                  <img src="/images/screenshots/11_rankings.png" alt="Rankings" className="w-full h-auto" />
                </div>
              </div>
            </div>

            {/* Feature 3 */}
            <div className="group relative flex flex-col gap-6 rounded-2xl border border-cream-border bg-background p-8 lg:p-10 shadow-sm transition-all hover:shadow-md overflow-hidden">
              <div className="space-y-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-terracotta/10 text-terracotta">
                  <Users className="h-5 w-5" />
                </div>
                <h3 className="text-xl font-bold text-foreground">Monitorías en vivo</h3>
                <p className="text-sm leading-relaxed text-warm-gray">
                  Sesiones grupales con monitores que te explican con tu propio código. Pregunta en el momento y recibe ayuda personalizada de expertos.
                </p>
              </div>
              <div className="mt-auto pt-6 -mx-4 -mb-10">
                <div className="rounded-xl border border-cream-border overflow-hidden shadow-md mx-4">
                  <img src="/images/screenshots/09_live_mentoring.png" alt="Mentoring" className="w-full h-auto" />
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
};

export default PlatformPreviewSection;
