import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Zap, GraduationCap, Users } from "lucide-react";

const features = [
  {
    icon: Zap,
    title: "Ejecucion real en sandbox",
    description:
      "Compilas y ejecutas codigo en servidores reales, dentro de un sandbox aislado. Sin instalar nada. Ves el resultado inmediatamente y el sistema evalua tu solucion contra casos de prueba.",
    color: "text-terracotta",
    bg: "bg-terracotta/10",
  },
  {
    icon: GraduationCap,
    title: "Contenido sin relleno",
    description:
      "Cada leccion va al punto. Material denso y riguroso disenado por ingenieros, sin videos de relleno ni contenido superficial. El nivel que necesitas para tus cursos universitarios mas dificiles.",
    color: "text-emerald-600",
    bg: "bg-emerald-500/10",
  },
  {
    icon: Users,
    title: "Comunidad y monitorias en vivo",
    description:
      "Estudiantes que entienden tus dudas porque estan resolviendo los mismos problemas. Monitores que te explican con tu propio codigo en sesiones grupales incluidas en tu plan.",
    color: "text-blue-600",
    bg: "bg-blue-500/10",
  },
];

const WhyDifferentSection = () => {
  const { ref, isVisible } = useScrollReveal({ threshold: 0.1 });

  return (
    <section className="border-t border-cream-border bg-[#f0eee4] py-24">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-16">
          <h2 className="mb-4 text-3xl font-semibold tracking-tight text-foreground">
            Por que es diferente
          </h2>
          <p className="max-w-lg leading-relaxed text-warm-gray">
            No es otro curso mas. Es una plataforma construida para que
            aprendas realmente, con ejecucion de codigo, feedback inmediato y
            una comunidad que te empuja.
          </p>
        </div>

        <div ref={ref} className="space-y-12">
          {features.map((feature, i) => (
            <div
              key={feature.title}
              className={`flex flex-col gap-8 md:flex-row md:items-center ${
                i % 2 === 1 ? "md:flex-row-reverse" : ""
              }`}
              style={{
                opacity: isVisible ? 1 : 0,
                transform: isVisible
                  ? "translateY(0)"
                  : "translateY(30px)",
                transition: `all 600ms cubic-bezier(0.16, 1, 0.3, 1) ${
                  i * 120
                }ms`,
              }}
            >
              {/* Icon + visual side */}
              <div className="flex-shrink-0 md:w-1/2">
                <div
                  className={`flex h-24 w-24 items-center justify-center rounded-2xl ${feature.bg} ${feature.color}`}
                >
                  <feature.icon className="h-10 w-10" />
                </div>
              </div>

              {/* Text side */}
              <div className="md:w-1/2">
                <h3 className="mb-3 text-xl font-bold text-foreground">
                  {feature.title}
                </h3>
                <p className="max-w-md leading-relaxed text-warm-gray">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default WhyDifferentSection;
