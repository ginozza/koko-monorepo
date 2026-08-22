import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Zap, GraduationCap, Users } from "lucide-react";

const features = [
  {
    icon: Zap,
    title: "Ejecución real en sandbox",
    description:
      "Compilas y ejecutas código en servidores reales. Sin instalar nada. El sistema evalúa tu solución contra casos de prueba ocultos al instante.",
    color: "text-terracotta",
    bg: "bg-terracotta/10",
    image: "/images/screenshots/06_course_workspace.png",
  },
  {
    icon: GraduationCap,
    title: "Contenido sin relleno",
    description:
      "Cada lección va al punto. Material diseñado por ingenieros, sin videos superficiales. El nivel que necesitas para tus cursos universitarios más difíciles.",
    color: "text-emerald-600",
    bg: "bg-emerald-500/10",
    image: "/images/screenshots/04_courses_list.png",
  },
  {
    icon: Users,
    title: "Comunidad activa",
    description:
      "Estudiantes que entienden tus dudas porque están resolviendo los mismos problemas. Monitores que te explican con tu propio código.",
    color: "text-blue-600",
    bg: "bg-blue-500/10",
    image: "/images/screenshots/10_community_threads.png",
  },
];

const WhyDifferentSection = () => {
  const { ref, isVisible } = useScrollReveal({ threshold: 0.1 });

  return (
    <section className="border-t border-cream-border bg-[#f0eee4] py-24 md:py-32">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-20 max-w-2xl">
          <h2 className="mb-6 text-3xl font-serif font-medium tracking-tight text-foreground md:text-5xl">
            Por qué es diferente
          </h2>
          <p className="text-lg leading-relaxed text-warm-gray">
            No es otro curso más. Es una plataforma construida para que
            aprendas realmente, con ejecución de código, feedback inmediato y
            una comunidad que te empuja.
          </p>
        </div>

        <div 
          ref={ref} 
          className="grid gap-8 lg:grid-cols-3"
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? "translateY(0)" : "translateY(24px)",
            transition: "all 700ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          {features.map((feature, i) => (
            <div
              key={feature.title}
              className="group flex flex-col rounded-2xl border border-cream-border bg-background shadow-sm hover:shadow-md transition-shadow overflow-hidden"
            >
              <div className="p-8 pb-6 flex-1">
                <div className={`mb-5 flex h-12 w-12 items-center justify-center rounded-xl ${feature.bg} ${feature.color}`}>
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="mb-3 text-xl font-bold text-foreground">
                  {feature.title}
                </h3>
                <p className="text-[15px] leading-relaxed text-warm-gray">
                  {feature.description}
                </p>
              </div>
              
              {/* Asset Box */}
              <div className="mt-auto px-6 pb-0 pt-4 bg-[#fcfbf9] border-t border-cream-border">
                <div className="overflow-hidden rounded-t-xl border border-b-0 border-cream-border shadow-inner mt-4 -mx-2">
                  <img 
                    src={feature.image} 
                    alt={feature.title} 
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

export default WhyDifferentSection;
