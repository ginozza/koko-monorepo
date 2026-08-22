import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Route, BookOpen, Play, ClipboardCheck } from "lucide-react";

const steps = [
  {
    icon: Route,
    title: "Elige tu ruta",
    description:
      "Compiladores, inteligencia artificial o sistemas operativos. Cada ruta está diseñada con profundidad académica y ejercicios progresivos.",
    image: "/images/screenshots/04_courses_list.png"
  },
  {
    icon: BookOpen,
    title: "Estudia con teoría y práctica",
    description:
      "Cada lección combina material teórico denso con ejercicios que se corrigen automáticamente. Sin relleno, sin videos innecesarios.",
    image: "/images/screenshots/06_course_workspace.png"
  },
  {
    icon: Play,
    title: "Ejecuta código en el sandbox",
    description:
      "Escribe, compila y ejecuta código real en un entorno aislado. El sistema evalúa tu solución contra casos de prueba y te da feedback inmediato.",
    image: "/images/screenshots/01_dashboard.png"
  },
  {
    icon: ClipboardCheck,
    title: "Avanza con evaluaciones",
    description:
      "Quizzes, laboratorios y proyectos. Mantén tu racha y mira cómo evolucionan tus seis ejes: Teoría, Código, Persistencia, Profundidad, Velocidad y Consistencia.",
    image: "/images/screenshots/07_profile.png"
  },
];

const HowItWorksSection = () => {
  const { ref, isVisible } = useScrollReveal({ threshold: 0.1 });

  return (
    <section className="py-24 bg-ivory">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-16">
          <h2 className="mb-4 text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
            Cómo funciona
          </h2>
          <p className="max-w-lg leading-relaxed text-warm-gray text-lg">
            Cuatro pasos. Desde que eliges tu ruta hasta que dominas los conceptos más difíciles de tu carrera.
          </p>
        </div>

        <div
          ref={ref}
          className="grid gap-6 md:grid-cols-2"
        >
          {steps.map((step, i) => (
            <div
              key={step.title}
              className="group relative flex flex-col rounded-2xl border border-cream-border bg-background p-1 shadow-sm transition-all hover:border-purple/20 hover:shadow-md overflow-hidden"
              style={{
                opacity: isVisible ? 1 : 0,
                transform: isVisible ? "translateY(0)" : "translateY(30px)",
                transition: `all 600ms cubic-bezier(0.16, 1, 0.3, 1) ${i * 100}ms`,
              }}
            >
              <div className="p-8 pb-6 flex-1">
                <div className="mb-5 flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple/10 text-purple transition-transform group-hover:scale-110">
                    <step.icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-semibold text-purple tracking-widest uppercase">
                    Paso {i + 1}
                  </span>
                </div>
                <h3 className="mb-3 text-xl font-bold text-foreground">
                  {step.title}
                </h3>
                <p className="text-[15px] leading-relaxed text-warm-gray max-w-sm">
                  {step.description}
                </p>
              </div>
              
              <div className="mt-auto px-6 pb-0 pt-4">
                <div className="overflow-hidden rounded-t-xl border border-b-0 border-cream-border bg-[#fcfbf9] shadow-inner">
                  <img 
                    src={step.image} 
                    alt={step.title}
                    className="w-full h-auto object-cover object-top opacity-90 transition-opacity group-hover:opacity-100"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HowItWorksSection;
