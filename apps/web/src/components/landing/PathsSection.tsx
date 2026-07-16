import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Cpu, Brain, HardDrive, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const paths = [
  {
    icon: HardDrive,
    title: "Sistemas Operativos",
    description:
      "Procesos, memoria, sistemas de archivos, concurrencia y sincronizacion. Implementa componentes reales de un sistema operativo desde cero.",
    modules: 9,
    color: "text-emerald-600",
    bg: "bg-emerald-500/10",
    size: "md:row-span-2",
  },
  {
    icon: Cpu,
    title: "Compiladores",
    description:
      "Analisis lexico, sintactico y semantico. Generacion de codigo intermedio y optimizacion. Construye tu propio compilador desde cero.",
    modules: 8,
    color: "text-terracotta",
    bg: "bg-terracotta/10",
    size: "",
  },
  {
    icon: Brain,
    title: "Inteligencia Artificial",
    description:
      "Busqueda, representacion del conocimiento, aprendizaje automatico, redes neuronales y procesamiento de lenguaje natural.",
    modules: 10,
    color: "text-blue-600",
    bg: "bg-blue-500/10",
    size: "",
  },
];

const PathsSection = () => {
  const { ref, isVisible } = useScrollReveal({ threshold: 0.1 });

  return (
    <section className="border-t border-cream-border bg-ivory py-24">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-16 md:flex md:items-end md:justify-between">
          <div>
            <h2 className="mb-3 text-3xl font-semibold tracking-tight text-foreground">
              Rutas de aprendizaje
            </h2>
            <p className="max-w-lg leading-relaxed text-muted-foreground">
              Tres caminos tecnicos disenados para llevarte del conocimiento
              teorico a la implementacion real. Cada ruta incluye teoria,
              ejercicios, laboratorios y evaluaciones.
            </p>
          </div>
          <Button
            asChild
            variant="outline"
            size="sm"
            className="mt-4 hidden border-cream-border text-foreground hover:bg-ivory hover:text-terracotta md:inline-flex"
          >
            <Link to="/courses">
              Ver todos los cursos
              <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div
          ref={ref}
          className="grid gap-4 md:grid-cols-2"
        >
          {paths.map((path, i) => (
            <div
              key={path.title}
              className={`group relative overflow-hidden rounded-xl border border-border/40 bg-card/50 p-6 transition-all hover:border-terracotta/20 hover:bg-card hover:shadow-md ${path.size}`}
              style={{
                opacity: isVisible ? 1 : 0,
                transform: isVisible ? "translateY(0)" : "translateY(24px)",
                transition: `all 600ms cubic-bezier(0.16, 1, 0.3, 1) ${i * 100}ms`,
              }}
            >
              {/* AI path gets a richer card */}
              {path.title === "Sistemas Operativos" ? (
                <div className="flex h-full flex-col">
                  <div
                    className={`mb-5 flex h-12 w-12 items-center justify-center rounded-xl ${path.bg} ${path.color}`}
                  >
                    <path.icon className="h-6 w-6" />
                  </div>
                  <h3 className="mb-3 text-xl font-bold text-foreground">
                    {path.title}
                  </h3>
                  <p className="mb-4 flex-1 text-sm leading-relaxed text-muted-foreground">
                    {path.description}
                  </p>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-muted-foreground">
                      {path.modules} modulos
                    </span>
                    <span className="font-medium text-emerald-600">
                      Ruta destacada
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <div
                    className={`mb-4 flex h-10 w-10 items-center justify-center rounded-lg ${path.bg} ${path.color} transition-colors group-hover:scale-110`}
                  >
                    <path.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mb-2 text-lg font-bold text-foreground">
                    {path.title}
                  </h3>
                  <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
                    {path.description}
                  </p>
                  <span className="font-mono text-xs font-medium text-muted-foreground">
                    {path.modules} modulos
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PathsSection;
