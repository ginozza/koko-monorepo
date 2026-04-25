import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";

const Terms = () => {
  return (
    <div className="min-h-screen bg-parchment">
      <LandingHeader />
      <main className="container mx-auto px-4 py-20 max-w-4xl">
        <h1 className="text-4xl font-serif font-bold text-foreground mb-8">Términos de Servicio</h1>
        <div className="prose prose-slate max-w-none text-warm-gray space-y-6">
          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">1. Aceptación de los Términos</h2>
            <p>
              Al acceder y utilizar Koko, aceptas cumplir y estar sujeto a estos Términos de Servicio. Si no estás de acuerdo con alguna parte de estos términos, no podrás utilizar nuestra plataforma.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">2. Uso de la Plataforma</h2>
            <p>
              Koko es una plataforma educativa diseñada para el aprendizaje técnico riguroso. Te comprometes a utilizar la plataforma de manera ética y legal, respetando los derechos de autor y la integridad académica de los contenidos.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">3. Cuentas de Usuario</h2>
            <p>
              Eres responsable de mantener la confidencialidad de tu cuenta y contraseña. Cualquier actividad realizada bajo tu cuenta será tu responsabilidad. Koko se reserva el derecho de suspender cuentas que violen nuestras políticas de seguridad o conducta.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">4. Propiedad Intelectual</h2>
            <p>
              Todo el contenido disponible en Koko, incluyendo textos, gráficos, logos, videos y código, es propiedad de Koko o de sus respectivos creadores y está protegido por las leyes de propiedad intelectual internacionales.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">5. Limitación de Responsabilidad</h2>
            <p>
              Koko proporciona herramientas de ejecución de código en un entorno seguro (sandbox). No nos hacemos responsables de daños indirectos resultantes del uso o la imposibilidad de uso de la plataforma.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">6. Modificaciones</h2>
            <p>
              Nos reservamos el derecho de modificar estos términos en cualquier momento. El uso continuado de la plataforma después de tales cambios constituirá tu aceptación de los nuevos términos.
            </p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
};

export default Terms;
