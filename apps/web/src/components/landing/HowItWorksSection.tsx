import { Terminal, Lightbulb, TrendingUp } from "lucide-react";

const steps = [
  {
    num: "01",
    icon: Lightbulb,
    title: "Teoría que no subestima tu inteligencia.",
    description:
      "Cambiamos los videos lentos y llenos de pausas por textos densos, rigurosos y bien diseñados. Aprendes al doble de velocidad leyendo como ingeniero.",
  },
  {
    num: "02",
    icon: Terminal,
    title: "Ejecución real en Sandbox aislado.",
    description:
      "Apenas terminas de leer, escribes código. Tu solución de C, C++ o Python compila y corre en la nube contra nuestros tests ocultos.",
  },
  {
    num: "03",
    icon: TrendingUp,
    title: "Mide tu evolución algorítmica.",
    description:
      "Desbloquea logros, sube en el ranking global y expande tu perfil hexagonal de habilidades. Gamificación seria para mentes serias.",
  },
];

const HowItWorksSection = () => {
  return (
    <section className="w-full bg-[#f0eee4]">
      <div className="container mx-auto px-4 md:px-8 py-24">
        
        <div className="grid lg:grid-cols-12 gap-16 items-center">
          
          <div className="lg:col-span-5">
            <h2 className="text-4xl font-serif font-bold tracking-tight text-foreground md:text-5xl lg:text-6xl mb-6 leading-tight">
              Diseñado para <br/><span className="text-terracotta">no parar de aprender.</span>
            </h2>
            <p className="text-xl text-warm-gray leading-relaxed mb-8">
              Olvídate de configurar entornos locales o ver tutoriales pasivos. Nuestro método combina rigor académico con fricción cero.
            </p>
          </div>

          <div className="lg:col-span-7 flex flex-col gap-8">
            {steps.map((step) => (
              <div key={step.num} className="group flex gap-6 bg-ivory p-6 md:p-8 rounded-2xl border border-cream-border shadow-sm hover:shadow-md transition-shadow">
                <div className="flex-shrink-0">
                  <span className="text-5xl font-serif font-black text-terracotta/20 group-hover:text-terracotta transition-colors">
                    {step.num}
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-3 mb-3">
                    <step.icon className="h-5 w-5 text-terracotta" />
                    <h3 className="text-xl font-bold text-foreground">
                      {step.title}
                    </h3>
                  </div>
                  <p className="text-warm-gray leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>

        </div>

      </div>
    </section>
  );
};

export default HowItWorksSection;
