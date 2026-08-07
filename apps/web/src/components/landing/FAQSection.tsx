import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const faqItems = [
  {
    q: "¿Qué es Koko y cómo funciona?",
    a: "Koko es una plataforma educativa en línea con teoría rigurosa y ejecución de código real en sandboxes aislados. Empezamos con ciencias de la computación de bajo nivel (compiladores, sistemas operativos, inteligencia artificial) y expandiremos a otras áreas. Puedes inscribirte, elegir una ruta de aprendizaje y empezar a estudiar inmediatamente.",
  },
  {
    q: "¿Necesito experiencia previa para empezar?",
    a: "Nuestros cursos asumen fundamentos de programación. Si ya sabes programar en al menos un lenguaje (C, Python, Java, etc.) y tienes nociones básicas de estructuras de datos, estás listo para empezar.",
  },
  {
    q: "¿Cómo funcionan los planes y qué incluye cada uno?",
    a: "Los tres planes comparten el mismo contenido base: clases textuales, ejercicios interactivos, exámenes, proyectos, certificados de completación, ejecución real de código en sandbox y comunidad de WhatsApp. La diferencia está en los laboratorios y las monitorías. Plan Base ($29.000 COP/mes): laboratorios con cuota de hasta 9 créditos (se recargan 2 cada 12 h), monitorías disponibles pagando por sesión. Plan Pro ($69.000 COP/mes): laboratorios ilimitados y monitorías académicas incluidas (~3 por mes). Plan Plus (próximamente): igual que Pro más cursos en formato de video con mayor detalle.",
  },
  {
    q: "¿Cómo funcionan las monitorías académicas?",
    a: "Las monitorías son sesiones en vivo con monitores académicos especializados. En promedio se realizan 3 monitorías de 2 horas por mes por curso, aproximadamente 1 por semana. Con el Plan Base puedes acceder a ellas pagando una tarifa por sesión. Con el Plan Pro están incluidas en tu suscripción sin costo adicional.",
  },
  {
    q: "¿Qué es la cuota de laboratorios?",
    a: "Los laboratorios son ejercicios que ejecutan tu código contra casos de prueba reales en un sandbox aislado. En el Plan Base tienes hasta 9 créditos de ejecución activos al mismo tiempo, y el sistema recarga 2 créditos cada 12 horas. En el Plan Pro y Plus los laboratorios son ilimitados.",
  },
  {
    q: "¿Hay periodo de prueba gratuito?",
    a: "Sí. Al registrarte obtienes acceso gratuito al primer módulo de cada ruta, con una ejecución en el sandbox incluida. Puedes explorar la plataforma, leer teoría, hacer quizzes y probar el entorno de ejecución sin pagar.",
  },
  {
    q: "¿Qué es el sandbox de ejecución?",
    a: "Es un entorno aislado donde tu código se ejecuta de verdad. Escribes tu solución, el sistema la ejecuta contra casos de prueba predefinidos y te da feedback inmediato: qué pasó, qué falló, qué esperaba el test. No es un simulador ni un editor de texto con resaltado de sintaxis.",
  },
  {
    q: "¿Quiénes son los monitores?",
    a: "Son ex monitores académicos universitarios con trayectoria comprobada en las materias que enseñan. Pasan por un proceso de validación antes de poder crear contenido, moderar la comunidad o dar mentorías.",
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
