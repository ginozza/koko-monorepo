import { Zap, Target, GraduationCap, Users, BarChart3 } from "lucide-react";

const features = [
  {
    icon: Zap,
    title: "Ejecución real",
    description: "Compilas y ejecutas en servidores reales, dentro de un sandbox aislado para evaluar lo que aprendes.",
  },
  {
    icon: Target,
    title: "Sin relleno",
    description: "Cada lección va al punto. Material denso, sin videos de relleno ni contenido superficial.",
  },
  {
    icon: GraduationCap,
    title: "Enfoque técnico",
    description: "Diseñado por y para ingenieros. El nivel que necesitas para tus cursos universitarios más difíciles.",
  },
  {
    icon: Users,
    title: "Comunidad activa",
    description: "Estudiantes que entienden tus dudas porque están resolviendo los mismos problemas que tú.",
  },
  {
    icon: BarChart3,
    title: "Perfil adaptativo",
    description: "Trackeamos tus habilidades para detectar fortalezas y debilidades, guiando tu aprendizaje técnico.",
  },
];

const WhyDifferentSection = () => {
  return (
    <section className="border-t border-cream-border bg-ivory py-24">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-3xl font-serif font-medium text-foreground">Por qué es diferente</h2>
          <p className="text-warm-gray max-w-xl mx-auto leading-relaxed">
            No es otro curso más, ni una monitoría genérica. Es una plataforma construida para que aprendas realmente, de manera autodidacta y con feedback.
          </p>
        </div>

        <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-5">
          {features.map((feature) => (
            <div key={feature.title} className="text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-lg bg-[#f0eee4] text-terracotta ring-shadow">
                <feature.icon className="h-6 w-6" />
              </div>
              <h3 className="mb-2 text-base font-semibold text-foreground">{feature.title}</h3>
              <p className="text-sm text-warm-gray leading-relaxed">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default WhyDifferentSection;
