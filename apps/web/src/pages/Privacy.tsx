import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";

const Privacy = () => {
  return (
    <div className="min-h-screen bg-parchment">
      <LandingHeader />
      <main className="container mx-auto px-4 py-20 max-w-4xl">
        <h1 className="text-4xl font-serif font-bold text-foreground mb-8">Política de Privacidad</h1>
        <div className="prose prose-slate max-w-none text-warm-gray space-y-6">
          <p className="text-lg italic">
            Tu privacidad es fundamental para nosotros. Esta política explica cómo manejamos tus datos en Koko.
          </p>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">1. Datos que Recopilamos</h2>
            <p>
              Recopilamos información básica para el funcionamiento de la plataforma:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Nombre y dirección de correo electrónico para la gestión de la cuenta.</li>
              <li>Progreso académico (ejercicios completados, XP, logros).</li>
              <li>Código ejecutado en nuestros sandboxes para propósitos de evaluación técnica.</li>
              <li>Logs de auditoría para garantizar la seguridad de la plataforma.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">2. Uso de la Información</h2>
            <p>
              Utilizamos tus datos exclusivamente para:
            </p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Personalizar tu experiencia de aprendizaje.</li>
              <li>Facilitar la mentoría y el feedback técnico.</li>
              <li>Generar rankings de comunidad y gestionar la tienda de cosméticos.</li>
              <li>Mejorar el rendimiento y la seguridad del sistema.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">3. Terceros y Servicios</h2>
            <p>
              No vendemos tus datos a terceros. Utilizamos servicios como Google Auth para la autenticación y pasarelas de pago seguras que cumplen con los estándares de la industria. Tus datos de ejecución de código se procesan en contenedores aislados.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">4. Cookies</h2>
            <p>
              Koko utiliza cookies técnicas esenciales para mantener tu sesión activa y mejorar la navegación. No utilizamos cookies de rastreo publicitario.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">5. Tus Derechos</h2>
            <p>
              Puedes solicitar el acceso, corrección o eliminación de tus datos personales en cualquier momento a través de la configuración de tu perfil o contactándonos directamente.
            </p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
};

export default Privacy;
