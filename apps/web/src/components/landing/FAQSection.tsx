import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const faqItems = [
  {
    q: "¿Qué es Koko y cómo funciona?",
    a: "Koko es una plataforma educativa en línea con teoría rigurosa y un espacio para escribir y ejecutar código desde el navegador. Empezamos con ciencias de la computación de bajo nivel (compiladores, sistemas operativos, inteligencia artificial) y expandiremos a otras áreas. Puedes inscribirte, elegir una ruta de aprendizaje y empezar a estudiar inmediatamente.",
  },
  {
    q: "¿Necesito experiencia previa para empezar?",
    a: "Nuestros cursos asumen fundamentos de programación. Si ya sabes programar en al menos un lenguaje (C, Python, Java, etc.) y tienes nociones básicas de estructuras de datos, estás listo para empezar.",
  },
  {
    q: "¿Cómo funcionan los planes y qué incluye cada uno?",
    a: "Los tres planes comparten teoría, ejercicios interactivos, exámenes, proyectos, certificados, ejecución de código desde el navegador y comunidad de WhatsApp. La diferencia está en Koko Lab y las monitorías. Plan Base: 1 parcial nuevo cada 24 horas. Plan Pro: hasta 10 parciales nuevos por día y monitorías académicas incluidas. Plan Plus: acceso ilimitado a Koko Lab más cursos en formato de video.",
  },
  {
    q: "¿Cómo funcionan las monitorías académicas?",
    a: "Las monitorías son sesiones en vivo con monitores académicos especializados. En promedio se realizan 3 monitorías de 2 horas por mes por curso, aproximadamente 1 por semana. Con el Plan Base puedes acceder a ellas pagando una tarifa por sesión. Con el Plan Pro están incluidas en tu suscripción sin costo adicional.",
  },
  {
    q: "¿Qué es la cuota de laboratorios?",
    a: "Koko Lab reúne parciales que puedes resolver y ejecutar desde el navegador. En el Plan Base puedes desbloquear 1 parcial nuevo cada 24 horas. En el Plan Pro puedes desbloquear hasta 10 por día y en el Plan Plus el acceso es ilimitado.",
  },
  {
    q: "¿Hay periodo de prueba gratuito?",
    a: "Sí. Al registrarte obtienes acceso gratuito a la primera clase completa del curso Fundamentos del Lenguaje C para Sistemas Operativos (con todas sus lecturas, quizzes y práctica de código en sandbox real). Para desbloquear las demás clases, los demás cursos y los parciales de Koko Lab, debes adquirir un plan.",
  },
  {
    q: "¿Cómo se ejecuta el código?",
    a: "Escribes tu solución y la ejecutas directamente desde el navegador. Koko compila el programa, lo evalúa con los casos del ejercicio y te muestra qué pasó en cada intento. No necesitas instalar compiladores ni herramientas adicionales.",
  },
  {
    q: "¿Cómo funciona la gamificación?",
    a: "Ganas XP por completar actividades, mantener rachas de estudio, participar en la comunidad y resolver ejercicios. El XP determina tu nivel y posición en el ranking. Además, puedes desbloquear ítems cosméticos (íconos, marcos, insignias) en la tienda usando XP.",
  },
  {
    q: "¿Puedo cancelar mi suscripción en cualquier momento?",
    a: "Sí. No hay contratos de permanencia ni penalizaciones por cancelación. Tu suscripción permanece activa hasta el final del periodo facturado.",
  },
  {
    q: "¿Qué tecnologías necesito para usar Koko?",
    a: "Solo necesitas un navegador web moderno y conexión a internet. Todo el entorno de desarrollo y ejecución está en la nube. No necesitas instalar compiladores, intérpretes ni herramientas adicionales en tu máquina.",
  },
];

const FAQSection = () => {
  const { ref, isVisible } = useScrollReveal({ threshold: 0.1 });

  return (
    <section className="border-t border-cream-border bg-ivory py-24">
      <div className="container mx-auto max-w-3xl px-4 md:px-8">
        <div className="mb-12 text-center">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-terracotta">FAQ</p>
          <h2 className="text-3xl font-semibold tracking-tight text-foreground">
            Preguntas frecuentes
          </h2>
          <p className="mt-3 text-sm text-muted-foreground">
            Todo lo que necesitas saber sobre Koko.
          </p>
        </div>

        <div
          ref={ref}
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? "translateY(0)" : "translateY(24px)",
            transition: "all 600ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          <Accordion type="single" collapsible className="rounded-xl border border-cream-border bg-card/50 px-6">
            {faqItems.map((item, i) => (
              <AccordionItem key={i} value={`faq-${i}`} className="border-cream-border last:border-b-0">
                <AccordionTrigger className="text-left text-foreground hover:text-terracotta hover:no-underline">
                  {item.q}
                </AccordionTrigger>
                <AccordionContent className="leading-relaxed text-muted-foreground">
                  {item.a}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
};

export default FAQSection;
