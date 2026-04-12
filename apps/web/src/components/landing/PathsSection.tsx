import { Cpu, Brain, HardDrive } from "lucide-react";

const paths = [
  {
    icon: Cpu,
    title: "Compiladores",
    description: "Análisis léxico, sintáctico, semántico. Generación de código intermedio y optimización. Construye tu propio compilador.",
    modules: 8,
  },
  {
    icon: Brain,
    title: "Inteligencia Artificial",
    description: "Búsqueda, representación del conocimiento, aprendizaje automático, redes neuronales y procesamiento de lenguaje natural.",
    modules: 10,
  },
  {
    icon: HardDrive,
    title: "Sistemas Operativos",
    description: "Procesos, memoria, sistemas de archivos, concurrencia y sincronización. Implementa componentes reales de un OS.",
    modules: 9,
  },
];

const PathsSection = () => {
  return (
    <section className="border-t border-border/30 bg-accent/30 py-24">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-3xl font-bold text-foreground">Rutas de aprendizaje</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Tres caminos técnicos diseñados para llevarte del conocimiento teórico a la implementación real.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {paths.map((path) => (
            <div
              key={path.title}
              className="group rounded-lg border border-border/50 bg-card/40 p-6 transition-all hover:border-primary/30 hover:bg-card/60"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary/20">
                <path.icon className="h-6 w-6" />
              </div>
              <h3 className="mb-2 text-lg font-semibold text-foreground">{path.title}</h3>
              <p className="mb-4 text-sm text-muted-foreground leading-relaxed">{path.description}</p>
              <span className="font-mono text-xs text-muted-foreground">{path.modules} módulos</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PathsSection;
