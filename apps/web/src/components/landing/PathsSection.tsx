import { BookOpen, Cpu, BrainCircuit, ArrowRight } from "lucide-react";

const paths = [
  {
    title: "Sistemas Operativos",
    description:
      "Aprende cómo funciona tu computador por debajo. Procesos, memoria, hilos y concurrencia. Construye partes de un SO real.",
    icon: Cpu,
    modules: 6,
    color: "text-blue-600",
    bg: "bg-blue-500/10",
    gradient: "from-blue-500/5 to-transparent",
    href: "/courses",
  },
  {
    title: "Compiladores",
    description:
      "Descubre cómo el código cobra vida. Lexers, parsers, árboles de sintaxis y generación de código de máquina.",
    icon: BookOpen,
    modules: 4,
    color: "text-emerald-600",
    bg: "bg-emerald-500/10",
    gradient: "from-emerald-500/5 to-transparent",
    href: "/courses",
    comingSoon: true,
  },
  {
    title: "Inteligencia Artificial",
    description:
      "Desde álgebra lineal hasta backpropagation. Implementa redes neuronales desde cero, sin cajas negras.",
    icon: BrainCircuit,
    modules: 5,
    color: "text-terracotta",
    bg: "bg-terracotta/10",
    gradient: "from-terracotta/5 to-transparent",
    href: "/courses",
    comingSoon: true,
  },
];

const PathsSection = () => {
  return (
    <section id="rutas" className="w-full bg-ivory">
      {/* We don't need min-h-[100dvh] here directly, StickyStack adds it to the wrapper! */}
      <div className="container mx-auto px-4 md:px-8 py-20">
        
        <div className="mb-16 md:flex md:items-end md:justify-between">
          <div className="max-w-2xl">
            <h2 className="mb-6 text-4xl font-serif font-medium tracking-tight text-foreground md:text-5xl">
              Ramas de aprendizaje
            </h2>
            <p className="text-lg leading-relaxed text-warm-gray">
              Elige tu ruta. Cada rama está diseñada para llevarte desde los fundamentos teóricos hasta la implementación práctica de nivel producción.
            </p>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
          {paths.map((path, i) => {
            const CardWrapper = path.comingSoon ? "div" : "a";
            return (
            <CardWrapper
              key={path.title}
              href={path.comingSoon ? undefined : path.href}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-cream-border bg-background p-8 transition-all duration-300 ${!path.comingSoon ? "hover:-translate-y-2 hover:shadow-xl hover:border-terracotta/30" : "opacity-80"}`}
            >
              <div className={`absolute inset-0 bg-gradient-to-br ${path.gradient} opacity-0 transition-opacity duration-500 group-hover:opacity-100`}></div>
              
              <div className="relative z-10">
                <div className={`mb-6 flex h-16 w-16 items-center justify-center rounded-2xl ${path.bg} ${path.color} transition-transform duration-500 ${!path.comingSoon && "group-hover:scale-110 group-hover:rotate-3"}`}>
                  <path.icon className="h-8 w-8" />
                </div>
                
                <h3 className="mb-4 text-2xl font-bold text-foreground">
                  {path.title}
                </h3>
                
                <p className="mb-8 text-base leading-relaxed text-warm-gray">
                  {path.description}
                </p>
              </div>

              <div className="relative z-10 flex items-center justify-between mt-auto pt-6 border-t border-cream-border">
                <span className="font-mono text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  {path.modules} Módulos
                </span>
                
                {path.comingSoon ? (
                  <span className="px-3 py-1 bg-warm-gray/10 text-warm-gray text-xs font-bold rounded-full uppercase tracking-widest">Próximamente</span>
                ) : (
                  <div className={`flex items-center gap-2 text-sm font-bold ${path.color} opacity-80 group-hover:opacity-100 transition-opacity`}>
                    Explorar
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                )}
              </div>
            </CardWrapper>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export default PathsSection;
