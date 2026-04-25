import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";

const Privacy = () => {
  return (
    <div className="min-h-screen bg-parchment">
      <LandingHeader />
      <main className="container mx-auto px-4 py-20 max-w-4xl">
        <div className="mb-10 rounded-2xl border border-cream-border bg-ivory px-6 py-8 shadow-sm md:px-8">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-terracotta">POLÍTICA DE PRIVACIDAD</p>
          <h1 className="text-4xl font-serif font-bold text-foreground">POLÍTICA DE TRATAMIENTO DE DATOS PERSONALES DE KOKO</h1>
          <p className="mt-4 text-sm text-warm-gray">Última actualización: 25 de abril de 2026</p>
        </div>

        <div className="prose prose-slate max-w-none text-warm-gray space-y-6">
          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">I. Responsable del Tratamiento.</h2>
            <p>Koko, correo de contacto: privacy@koko.edu.co, es responsable del tratamiento de los datos personales tratados bajo esta Política.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">II. Objeto.</h2>
            <p>Esta Política regula recolección, almacenamiento, uso, circulación, protección y supresión de datos personales tratados por Koko.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">III. Marco Normativo.</h2>
            <p>Esta Política se interpreta conforme:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Constitución Política de Colombia.</li>
              <li>Ley 1581 de 2012.</li>
              <li>Decreto 1074 de 2015.</li>
              <li>Normativa aplicable emitida por la Superintendencia de Industria y Comercio.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">IV. Principios.</h2>
            <p>El tratamiento se rige por los principios de legalidad, finalidad, libertad, veracidad, transparencia, acceso restringido, seguridad y confidencialidad.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">V. Datos Tratados.</h2>
            <p>Koko podrá tratar datos como:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>información de registro;</li>
              <li>información de cuenta;</li>
              <li>progreso académico;</li>
              <li>uso de la plataforma;</li>
              <li>registros técnicos;</li>
              <li>datos de pagos procesados por terceros.</li>
            </ul>
            <p>No almacenamos datos completos de tarjetas.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">VI. Finalidades.</h2>
            <p>Los datos podrán tratarse para:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>prestar servicios;</li>
              <li>operar la plataforma;</li>
              <li>personalizar experiencia;</li>
              <li>soporte;</li>
              <li>seguridad;</li>
              <li>analítica;</li>
              <li>prevención de fraude;</li>
              <li>cumplimiento legal.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">VII. Derechos del Titular.</h2>
            <p>El titular podrá:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>conocer sus datos;</li>
              <li>actualizarlos;</li>
              <li>rectificarlos;</li>
              <li>solicitar supresión cuando proceda;</li>
              <li>revocar autorización cuando sea legalmente procedente;</li>
              <li>presentar quejas ante la Superintendencia de Industria y Comercio.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">VIII. Consultas y Reclamos.</h2>
            <p>Las consultas podrán dirigirse a privacy@koko.edu.co</p>
            <p>Se tramitarán en los plazos legales aplicables.</p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
};

export default Privacy;
