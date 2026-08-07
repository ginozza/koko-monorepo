import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Code2, Trophy, Users } from "lucide-react";

const highlights = [
  {
    icon: Code2,
    title: "Editor integrado con sandbox",
    description:
      "Escribe, compila y ejecuta codigo real sin instalar nada. El sistema evalua automaticamente tu solucion contra casos de prueba y te da feedback inmediato.",
  },
  {
    icon: Trophy,
    title: "Perfil adaptativo",
    description:
      "Tu perfil crece con cada actividad: Teoría, Código, Persistencia, Profundidad, Velocidad y Consistencia. El hexágono refleja exactamente cómo estudias, no solo cuánto.",
  },
  {
    icon: Users,
    title: "Monitorias en vivo",
    description:
      "Sesiones grupales con monitores que te explican con tu propio codigo. Pregunta en el momento y recibe ayuda personalizada.",
  },
];

const PlatformPreviewSection = () => {
  const { ref, isVisible } = useScrollReveal({ threshold: 0.05 });

  return (
    <section className="border-t border-cream-border bg-parchment py-24">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-12">
          <h2 className="mb-3 text-3xl font-semibold tracking-tight text-foreground">
            La plataforma por dentro
          </h2>
        </div>

        <div
          ref={ref}
          className="grid gap-8 md:grid-cols-3"
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? "translateY(0)" : "translateY(16px)",
            transition: "all 600ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          {highlights.map((item) => (
            <div key={item.title} className="group">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-[#f0eee4] text-terracotta transition-transform group-hover:scale-110">
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="mb-2 text-base font-semibold text-foreground">
                {item.title}
              </h3>
              <p className="text-sm leading-relaxed text-warm-gray">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PlatformPreviewSection;
