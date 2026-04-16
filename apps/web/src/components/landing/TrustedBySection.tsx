import { Quote, Star } from "lucide-react";

const testimonials = [
  {
    quote:
      "Bajonivel nos permite evaluar procesos, concurrencia y manejo de recursos en un entorno que se siente real. Es una base solida para llevar Sistemas Operativos mas alla de la teoria.",
    author: "German Sanchez",
    context: "Profesor de Sistemas Operativos",
    rating: 5,
  },
  {
    quote:
      "En Compiladores, la plataforma facilita conectar analisis lexico, sintactico y semantico con laboratorios ejecutables. El estudiante practica con rigor y evidencia concreta de avance.",
    author: "Esmeide Leal",
    context: "Profesor de Compiladores",
    rating: 4,
  },
  {
    quote:
      "Me sirvio para practicar para parciales con laboratorios reales y feedback rapido. Senti avance semanal en vez de solo leer diapositivas.",
    author: "Daniela Rojas",
    context: "Estudiante de Ingenieria de Sistemas",
    rating: 4,
  },
  {
    quote:
      "Lo mejor fue ejecutar codigo y comparar resultados con criterios claros. Es util para estudiar en serio sin depender de clases pasivas.",
    author: "Kevin Pinedo",
    context: "Estudiante de Ingenieria de Sistemas",
    rating: 3.5,
  },
];

const TrustedBySection = () => {
  return (
    <section className="py-16 md:py-20">
      <div className="container mx-auto px-4 md:px-8">
        <div className="grid gap-4 md:grid-cols-2">
          {testimonials.map((item, index) => (
            <article
              key={item.author}
              className={`relative rounded-2xl border border-border/40 bg-background/70 p-4 pr-12 shadow-xl shadow-primary/5 backdrop-blur-sm transition-transform duration-300 hover:-translate-y-1 ${
                index % 2 === 0
                  ? "md:-translate-y-1 md:hover:-translate-y-3"
                  : "md:translate-y-2 md:hover:-translate-y-1"
              }`}
            >
              <div className="absolute right-3 top-3 flex items-center gap-1" aria-label={`Calificacion ${item.rating} de 5`}>
                {Array.from({ length: 5 }).map((_, starIndex) => {
                  const isFull = item.rating >= starIndex + 1;
                  const isHalf = !isFull && item.rating >= starIndex + 0.5;

                  return (
                    <span
                      key={`${item.author}-star-${starIndex}`}
                      className={`relative inline-flex h-4 w-4 items-center justify-center rounded-sm ${
                        isFull
                          ? "bg-emerald-500 text-white"
                          : isHalf
                            ? "bg-muted text-white"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {isHalf && <span className="absolute inset-y-0 left-0 w-1/2 rounded-l-sm bg-emerald-500" />}
                      <Star className="relative z-10 h-2.5 w-2.5 fill-current" />
                    </span>
                  );
                })}
              </div>
              <Quote className="mb-2 h-4 w-4 text-primary" />
              <p className="text-sm text-foreground">{item.quote}</p>
              <p className="mt-3 text-xs font-semibold uppercase tracking-wide text-primary">{item.author}</p>
              <p className="text-xs text-muted-foreground">{item.context}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default TrustedBySection;
