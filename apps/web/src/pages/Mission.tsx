import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import { Link } from "react-router-dom";

const Mission = () => (
  <div className="min-h-screen bg-parchment force-light">
    <LandingHeader />
    <main className="container mx-auto px-4 py-20 max-w-4xl">
      <div className="mb-10 rounded-2xl border border-cream-border bg-ivory px-6 py-8 shadow-sm md:px-8">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-terracotta">MISIÓN</p>
        <h1 className="text-4xl font-serif font-bold text-foreground">NUESTRA MISIÓN</h1>
        <p className="mt-4 text-sm text-warm-gray">
          Ofrecer cursos rigurosos de ciencias de la computacion donde la teoria se encuentra con la practica en entornos reales de ejecucion.
        </p>
      </div>

      <div className="prose prose-slate max-w-none text-warm-gray space-y-6">
        <section>
          <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">Contenido denso, sin relleno</h2>
          <p>Cada modulo esta disenado por y para ingenieros. Sin videos de 20 horas ni proyectos irrelevantes. Solo lo que necesitas para entender como funcionan las cosas por dentro.</p>
        </section>

        <section>
          <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">Sandbox de ejecucion real</h2>
          <p>No simulamos. Tu codigo se ejecuta en entornos aislados con verificacion automatica contra casos de prueba. Feedback inmediato sobre cada intento.</p>
        </section>

        <section>
          <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">Evaluacion con rigor academico</h2>
          <p>Examenes, laboratorios, proyectos y ejercicios de codigo calificados automaticamente. El sistema no te deja avanzar sin demostrar comprension real.</p>
        </section>

        <section>
          <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">Tres casas del conocimiento</h2>
          <p>Organizamos nuestro contenido en tres verticales fundamentales de las ciencias de la computacion:</p>
          <ul className="list-disc pl-6 space-y-2">
            <li><strong className="text-foreground">Compiladores</strong> — Analisis lexico, sintactico, semantico, generacion de codigo y optimizacion.</li>
            <li><strong className="text-foreground">Sistemas Operativos</strong> — Procesos, memoria, filesystems, concurrencia y scheduling.</li>
            <li><strong className="text-foreground">Inteligencia Artificial</strong> — Busqueda, representacion del conocimiento, ML y NLP.</li>
          </ul>
          <p className="mt-4">
            <Link to="/courses" className="text-terracotta hover:underline font-medium">Explorar rutas de aprendizaje →</Link>
          </p>
        </section>
      </div>
    </main>
    <LandingFooter />
  </div>
);

export default Mission;
