import { useState } from "react";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import { ChevronDown } from "lucide-react";

const faqItems = [
  {
    q: "Que es Koko y como funciona?",
    a: "Koko es una plataforma educativa en linea con teoria rigurosa y ejecucion de codigo real en sandboxes aislados. Empezamos con ciencias de la computacion de bajo nivel (compiladores, sistemas operativos, inteligencia artificial) y expandiremos a otras areas. Puedes inscribirte, elegir una ruta de aprendizaje y empezar a estudiar inmediatamente.",
  },
  {
    q: "Necesito experiencia previa para empezar?",
    a: "Nuestros cursos asumen fundamentos de programacion. Si ya sabes programar en al menos un lenguaje (C, Python, Java, etc.) y tienes nociones basicas de estructuras de datos, estas listo para empezar. Si estas en los primeros semestres de ingenieria de sistemas, Koko es para ti.",
  },
  {
    q: "Como funcionan los precios y los planes?",
    a: "Ofrecemos tres planes: Base ($29,000 COP/mes) con acceso a teoria, quizzes y foro; Pro ($69,000 COP/mes) que agrega soporte prioritario, videos exclusivos y monitorias grupales; y Plus ($99,000 COP/mes) con sesiones en grupos reducidos, revision de codigo prioritaria y preparacion intensiva para examenes.",
  },
  {
    q: "Hay periodo de prueba gratuito?",
    a: "Si. Al registrarte obtienes acceso gratuito al primer modulo de cada ruta, con una ejecucion en el sandbox incluida. Puedes explorar la plataforma, leer teoria, hacer quizzes y probar el entorno de ejecucion sin pagar. Cuando quieras acceder al contenido completo, eliges el plan que mejor se adapte a ti.",
  },
  {
    q: "Que es el sandbox de ejecucion?",
    a: "Es un entorno aislado donde tu codigo se ejecuta de verdad. Escribes tu solucion, el sistema la ejecuta contra casos de prueba predefinidos y te da feedback inmediato: que paso, que fallo, que esperaba el test. No es un simulador ni un editor de texto con resaltado de sintaxis.",
  },
  {
    q: "Quienes son los monitores?",
    a: "Son ex monitores academicos universitarios con trayectoria comprobada en las materias que ensenan. Pasan por un proceso de validacion antes de poder crear contenido, moderar la comunidad o dar mentorias. Solo aceptamos monitores con experiencia demostrable.",
  },
  {
    q: "Como funciona la gamificacion?",
    a: "Ganas XP por completar actividades, mantener rachas de estudio, participar en la comunidad y resolver ejercicios. El XP determina tu nivel y posicion en el ranking. Ademas, puedes desbloquear items cosmeticos (iconos, marcos, insignias) en la tienda usando XP.",
  },
  {
    q: "Puedo cancelar mi suscripcion en cualquier momento?",
    a: "Si. No hay contratos de permanencia ni penalizaciones por cancelacion. Tu suscripcion permanece activa hasta el final del periodo facturado. Puedes gestionar tu suscripcion desde la pagina de Billing en tu cuenta.",
  },
  {
    q: "Ofrecen descuentos para estudiantes o planes institucionales?",
    a: "Estamos desarrollando un plan B2B para universidades y departamentos academicos. Si eres profesor o coordinador de programa, escribenos a hola@kokoacademy.xyz para explorar una licencia institucional.",
  },
  {
    q: "Que tecnologias necesito para usar Koko?",
    a: "Solo necesitas un navegador web moderno y conexion a internet. Todo el entorno de desarrollo y ejecucion esta en la nube. No necesitas instalar compiladores, interpretes ni herramientas adicionales en tu maquina.",
  },
];

const FAQ = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const toggle = (i: number) => setOpenIndex(openIndex === i ? null : i);

  return (
    <div className="min-h-screen bg-parchment force-light">
      <LandingHeader />
      <main className="container mx-auto px-4 py-20 max-w-3xl">
        <div className="mb-10 rounded-2xl border border-cream-border bg-ivory px-6 py-8 shadow-sm md:px-8">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-terracotta">FAQ</p>
          <h1 className="text-4xl font-serif font-bold text-foreground">PREGUNTAS FRECUENTES</h1>
          <p className="mt-4 text-sm text-warm-gray">Todo lo que necesitas saber sobre Koko.</p>
        </div>

        <div className="space-y-3">
          {faqItems.map((item, i) => (
            <div
              key={i}
              className="rounded-xl border border-cream-border bg-ivory overflow-hidden"
            >
              <button
                onClick={() => toggle(i)}
                className="w-full flex items-center justify-between px-6 py-4 text-left hover:bg-cream-border/30 transition-colors"
              >
                <span className="font-medium text-foreground pr-4">{item.q}</span>
                <ChevronDown
                  className={`h-5 w-5 text-warm-gray flex-shrink-0 transition-transform duration-200 ${
                    openIndex === i ? "rotate-180" : ""
                  }`}
                />
              </button>
              {openIndex === i && (
                <div className="px-6 pb-4 text-warm-gray leading-relaxed">
                  {item.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </main>
      <LandingFooter />
    </div>
  );
};

export default FAQ;
