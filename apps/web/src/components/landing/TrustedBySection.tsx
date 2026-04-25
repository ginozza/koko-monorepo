import { Quote, Star } from "lucide-react";

const testimonials = [
  {
    quote:
      "Koko nos permite evaluar procesos, concurrencia y manejo de recursos en un entorno que se siente real. Es una base sólida para llevar Sistemas Operativos más allá de la teoría.",
    author: "German Sanchez",
    context: "Profesor de Sistemas Operativos",
    rating: 5,
  },
  {
    quote:
      "En Compiladores, la plataforma facilita conectar análisis léxico, sintáctico y semántico con laboratorios ejecutables. El estudiante practica con rigor y evidencia concreta de avance.",
    author: "Esmeide Leal",
    context: "Profesor de Compiladores",
    rating: 4,
  },
  {
    quote:
      "Me sirvió para practicar para parciales con laboratorios reales y feedback rápido. Sentí avance semanal en vez de solo leer diapositivas.",
    author: "Daniela Rojas",
    context: "Estudiante de Ingeniería de Sistemas",
    rating: 4,
  },
  {
    quote:
      "Lo mejor fue ejecutar código y comparar resultados con criterios claros. Es útil para estudiar en serio sin depender de clases pasivas.",
    author: "Kevin Pinedo",
    context: "Estudiante de Ingeniería de Sistemas",
    rating: 3.5,
  },
];

const TrustedBySection = () => {
  return (
    <section className="py-16 md:py-20 bg-parchment">
      <div className="container mx-auto px-4 md:px-8">
        <div className="grid gap-4 md:grid-cols-2">
          {testimonials.map((item, index) => (
            <article
              key={item.author}
              className={`relative rounded-xl border border-cream-border bg-ivory p-6 shadow-sm transition-transform duration-300 hover:-translate-y-1 ring-shadow ${
                index % 2 === 0
                  ? "md:-translate-y-1 md:hover:-translate-y-3"
                  : "md:translate-y-2 md:hover:-translate-y-1"
              }`}
            >
              <div className="absolute right-4 top-4 flex items-center gap-1" aria-label={`Calificacion ${item.rating} de 5`}>
                {Array.from({ length: 5 }).map((_, starIndex) => {
                  const isFull = item.rating >= starIndex + 1;
                  const isHalf = !isFull && item.rating >= starIndex + 0.5;

                  return (
                    <span
                      key={`${item.author}-star-${starIndex}`}
                      className={`relative inline-flex h-4 w-4 items-center justify-center rounded-sm ${
                        isFull
                          ? "bg-terracotta text-white"
                          : isHalf
                            ? "bg-[#e0ddd0] text-white"
                            : "bg-[#e0ddd0] text-warm-gray"
                      }`}
                    >
                      {isHalf && <span className="absolute inset-y-0 left-0 w-1/2 rounded-l-sm bg-terracotta" />}
                      <Star className="relative z-10 h-2.5 w-2.5 fill-current" />
                    </span>
                  );
                })}
              </div>
              <Quote className="mb-4 h-5 w-5 text-terracotta" />
              <p className="text-sm text-foreground leading-relaxed mb-4">{item.quote}</p>
              <p className="mt-auto text-xs font-semibold uppercase tracking-wide text-terracotta">{item.author}</p>
              <p className="text-xs text-warm-gray">{item.context}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TrustedBySection;
