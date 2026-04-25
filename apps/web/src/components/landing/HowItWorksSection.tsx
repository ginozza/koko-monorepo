import { Route, BookOpen, Play, ClipboardCheck } from "lucide-react";

const steps = [
  {
    icon: Route,
    title: "Elige tu ruta",
    description: "Selecciona compiladores, IA o sistemas operativos según tu interés o necesidad académica.",
  },
  {
    icon: BookOpen,
    title: "Aprende con teoría y práctica",
    description: "Estudia conceptos con material dedicado y resuelve ejercicios progresivos.",
  },
  {
    icon: Play,
    title: "Ejecuta código real",
    description: "Escribe, compila y ejecuta código.",
  },
  {
    icon: ClipboardCheck,
    title: "Evalúa tus conocimientos",
    description: "Evalúa tus conocimientos mediante quizes y laboratorios.",
  },
];

const HowItWorksSection = () => {
  return (
    <section className="py-24 bg-parchment">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-3xl font-serif font-medium text-foreground">Cómo funciona</h2>
          <p className="text-warm-gray max-w-xl mx-auto leading-relaxed">
            Un flujo directo: elige, aprende, ejecuta, evalúate
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, i) => (
            <div key={step.title} className="relative text-center rounded-xl border border-cream-border bg-ivory p-6 shadow-sm ring-shadow">
              <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[#f0eee4] text-terracotta">
                <step.icon className="h-6 w-6" />
              </div>
              <span className="mb-2 block font-mono text-xs text-terracotta font-medium">0{i + 1}</span>
              <h3 className="mb-2 text-lg font-bold text-foreground">{step.title}</h3>
              <p className="text-sm text-warm-gray leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default HowItWorksSection;
