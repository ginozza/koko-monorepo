import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";

const Vision = () => (
  <div className="min-h-screen bg-parchment force-light">
    <LandingHeader />
    <main className="container mx-auto px-4 py-20 max-w-4xl">
      <div className="mb-10 rounded-2xl border border-cream-border bg-ivory px-6 py-8 shadow-sm md:px-8">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-terracotta">VISIÓN</p>
        <h1 className="text-4xl font-serif font-bold text-foreground">NUESTRA VISIÓN</h1>
        <p className="mt-4 text-sm text-warm-gray">
          Convertirnos en la plataforma de referencia en Latinoamerica para aprender ciencias de la computacion de bajo nivel con rigor academico y practica real.
        </p>
      </div>

      <div className="prose prose-slate max-w-none text-warm-gray space-y-6">
        <p>
          Formar ingenieros que no solo consuman tecnologia, sino que entiendan como funciona por dentro: compiladores, sistemas operativos, inteligencia artificial y mas.
        </p>
        <p>
          Creemos que el acceso a educacion tecnica de alto nivel no deberia depender de estar en una universidad de elite. Koko democratiza el aprendizaje riguroso.
        </p>
        <p>
          Construir una red de estudiantes, mentores y profesionales conectados por el interes genuino en las profundidades tecnicas, mas alla de modas pasajeras.
        </p>
        <p>
          Imaginamos un futuro donde cada concepto teorico venga acompanado de un entorno real de ejecucion, feedback inmediato y evaluacion automatica.
        </p>

        <h2 className="text-2xl font-serif font-semibold text-foreground mt-10 mb-4">Expansion continua</h2>
        <p>
          Koko nunca dejara de crecer. Mas cursos, mas monitores, mas estudiantes, mas areas de conocimiento.
          Lo que hoy son tres casas — Compiladores, Sistemas Operativos e Inteligencia Artificial — manana seran
          tambien Estructuras de Datos, Redes, Bases de Datos, Ciberseguridad y todo lo que la comunidad demande.
        </p>
        <p>
          Y no solo contenido. Nuestra ambicion es que completar una ruta en Koko tenga peso real: certificados
          que hablen por si solos, que cualquiera que los vea reconozca el nivel de exigencia y la profundidad
          tecnica que hay detras. El sello Koko debe ser sinonimo de "esta persona sabe demostrar lo que sabe".
        </p>

        <blockquote className="border-l-4 border-terracotta bg-ivory p-6 rounded-r-xl my-8">
          <p className="text-xl font-serif italic text-foreground mb-2 not-prose">
            為學日益，為道日損
          </p>
          <p className="text-sm text-warm-gray leading-relaxed">
            "En la busqueda del conocimiento, cada dia se gana algo. En la busqueda de la maestria, cada dia algo se desprende."
          </p>
          <footer className="text-sm text-warm-gray mt-2">— Lao Tse, Tao Te Ching, Capitulo 48</footer>
        </blockquote>
      </div>
    </main>
    <LandingFooter />
  </div>
);

export default Vision;
