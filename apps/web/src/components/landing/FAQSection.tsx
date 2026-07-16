import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const faqItems = [
  {
    q: "Que es Koko y como funciona?",
    a: "Koko es una plataforma educativa en linea con teoria rigurosa y ejecucion de codigo real en sandboxes aislados. Empezamos con ciencias de la computacion de bajo nivel (compiladores, sistemas operativos, inteligencia artificial) y expandiremos a otras areas. Puedes inscribirte, elegir una ruta de aprendizaje y empezar a estudiar inmediatamente.",
  },
  {
    q: "Necesito experiencia previa para empezar?",
    a: "Nuestros cursos asumen fundamentos de programacion. Si ya sabes programar en al menos un lenguaje (C, Python, Java, etc.) y tienes nociones basicas de estructuras de datos, estas listo para empezar.",
  },
  {
    q: "Como funcionan los precios y los planes?",
    a: "Ofrecemos tres planes: Base ($29,000 COP/mes) con acceso a teoria, quizzes y foro; Pro ($69,000 COP/mes) que agrega soporte prioritario, videos exclusivos y monitorias grupales; y Plus ($99,000 COP/mes) con sesiones en grupos reducidos, revision de codigo prioritaria y preparacion intensiva para examenes.",
  },
  {
    q: "Hay periodo de prueba gratuito?",
    a: "Si. Al registrarte obtienes acceso gratuito al primer modulo de cada ruta, con una ejecucion en el sandbox incluida. Puedes explorar la plataforma, leer teoria, hacer quizzes y probar el entorno de ejecucion sin pagar.",
  },
  {
    q: "Que es el sandbox de ejecucion?",
    a: "Es un entorno aislado donde tu codigo se ejecuta de verdad. Escribes tu solucion, el sistema la ejecuta contra casos de prueba predefinidos y te da feedback inmediato: que paso, que fallo, que esperaba el test. No es un simulador ni un editor de texto con resaltado de sintaxis.",
  },
  {
    q: "Quienes son los monitores?",
    a: "Son ex monitores academicos universitarios con trayectoria comprobada en las materias que ensenan. Pasan por un proceso de validacion antes de poder crear contenido, moderar la comunidad o dar mentorias.",
  },
  {
    q: "Como funciona la gamificacion?",
    a: "Ganas XP por completar actividades, mantener rachas de estudio, participar en la comunidad y resolver ejercicios. El XP determina tu nivel y posicion en el ranking. Ademas, puedes desbloquear items cosmeticos (iconos, marcos, insignias) en la tienda usando XP.",
  },
  {
    q: "Puedo cancelar mi suscripcion en cualquier momento?",
    a: "Si. No hay contratos de permanencia ni penalizaciones por cancelacion. Tu suscripcion permanece activa hasta el final del periodo facturado.",
  },
  {
    q: "Que tecnologias necesito para usar Koko?",
    a: "Solo necesitas un navegador web moderno y conexion a internet. Todo el entorno de desarrollo y ejecucion esta en la nube. No necesitas instalar compiladores, interpretes ni herramientas adicionales en tu maquina.",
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
