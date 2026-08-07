import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Route, BookOpen, Play, ClipboardCheck } from "lucide-react";

const steps = [
  {
    icon: Route,
    title: "Elige tu ruta",
    description:
      "Compiladores, inteligencia artificial o sistemas operativos. Cada ruta esta disenada con profundidad academica y ejercicios progresivos.",
  },
  {
    icon: BookOpen,
    title: "Estudia con teoria y practica",
    description:
      "Cada leccion combina material teorico denso con ejercicios que se corrigen automaticamente. Sin relleno, sin videos innecesarios.",
  },
  {
    icon: Play,
    title: "Ejecuta codigo en el sandbox",
    description:
      "Escribe, compila y ejecuta codigo real en un entorno aislado. El sistema evalua tu solucion contra casos de prueba y te da feedback inmediato.",
  },
  {
    icon: ClipboardCheck,
    title: "Avanza con evaluaciones",
    description:
      "Quizzes, laboratorios y proyectos con revisión automática. Gana XP, mantén tu racha y mira cómo evolucionan tus seis ejes: Teoría, Código, Persistencia, Profundidad, Velocidad y Consistencia.",
  },
];

const HowItWorksSection = () => {
  const { ref, isVisible } = useScrollReveal({ threshold: 0.1 });

  return (
    <section className="py-24 bg-ivory">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-14">
          <h2 className="mb-3 text-3xl font-semibold tracking-tight text-foreground">
            Como funciona
          </h2>
          <p className="max-w-lg leading-relaxed text-warm-gray">
            Cuatro pasos. Desde que eliges tu ruta hasta que dominas los conceptos mas dificiles de tu carrera.
          </p>
        </div>

        <div
          ref={ref}
          className="grid gap-4 md:grid-cols-2"
        >
          {steps.map((step, i) => (
            <div
              key={step.title}
              className={`group relative rounded-xl border border-cream-border bg-background p-6 shadow-sm transition-all hover:border-terracotta/20 hover:shadow-md ${
                i === 0 ? "md:row-span-1" : ""
              }`}
              style={{
                opacity: isVisible ? 1 : 0,
                transform: isVisible ? "translateY(0)" : "translateY(20px)",
                transition: `all 500ms cubic-bezier(0.16, 1, 0.3, 1) ${i * 80}ms`,
              }}
            >
              <div className="mb-4 flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f0eee4] text-terracotta transition-transform group-hover:scale-110">
                  <step.icon className="h-5 w-5" />
                </div>
                <span className="font-mono text-xs font-medium text-terracotta">
                  {i + 1}
                </span>
              </div>
              <h3 className="mb-2 text-lg font-semibold text-foreground">
                {step.title}
              </h3>
              <p className="text-sm leading-relaxed text-warm-gray">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HowItWorksSection;
