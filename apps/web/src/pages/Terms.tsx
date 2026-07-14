import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";

const Terms = () => {
  return (
    <div className="min-h-screen bg-parchment force-light">
      <LandingHeader />
      <main className="container mx-auto px-4 py-20 max-w-4xl">
        <div className="mb-10 rounded-2xl border border-cream-border bg-ivory px-6 py-8 shadow-sm md:px-8">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-terracotta">TÉRMINOS DE SERVICIO</p>
          <h1 className="text-4xl font-serif font-bold text-foreground">TÉRMINOS Y CONDICIONES DE USO DE KOKO</h1>
          <p className="mt-4 text-sm text-warm-gray">Última actualización: 25 de abril de 2026</p>
        </div>

        <div className="prose prose-slate max-w-none text-warm-gray space-y-6">
          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">1. Aceptación.</h2>
            <p>Al acceder, registrarse o utilizar Koko, el usuario acepta quedar obligado por estos Términos.</p>
            <p>Si no está de acuerdo con ellos, deberá abstenerse de utilizar la plataforma.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">2. Servicio.</h2>
            <p>Koko ofrece acceso a herramientas educativas digitales, incluyendo contenidos, laboratorios, ejercicios interactivos, comunidad, recursos académicos y servicios asociados.</p>
            <p>Koko es una plataforma tecnológica educativa y no constituye institución universitaria ni reemplaza programas oficiales.</p>
            <p>No se garantiza resultado académico específico alguno.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">3. Elegibilidad.</h2>
            <p>El usuario declara tener capacidad legal para aceptar estos Términos.</p>
            <p>Si usa el servicio en nombre de una organización, declara tener autoridad para obligarla.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">4. Cuenta.</h2>
            <p>El usuario es responsable de mantener la confidencialidad de sus credenciales y de toda actividad bajo su cuenta.</p>
            <p>Koko podrá suspender cuentas por fraude, abuso, uso indebido o violación de estos Términos.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">5. Suscripciones y Pagos.</h2>
            <p>Al contratar un plan pago, el usuario acepta los cargos aplicables y su periodicidad.</p>
            <p>Las suscripciones podrán renovarse automáticamente salvo cancelación previa.</p>
            <p>Los precios pueden modificarse prospectivamente mediante notificación razonable.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">6. Reembolsos y Cancelaciones.</h2>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.1 Derecho de Arrepentimiento.</h3>
            <p>El usuario tiene hasta cuarenta y ocho (48) horas desde la confirmación del pago para solicitar el reembolso total de su suscripción, siempre que no haya hecho uso de los recursos de ejecución de código (sandbox) ni haya agendado mentorías. Koko reembolsará el 100% del valor pagado, asumiendo el costo de la comisión de la pasarela de pago.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.2 Reembolso Parcial.</h3>
            <p>Entre las 48 horas y los siete (7) días calendario desde el pago, el usuario podrá solicitar reembolso parcial. Se deducirá la comisión de la pasarela de pago y un proporcional correspondiente al uso efectivo de la plataforma (ejecuciones de código, mentorías agendadas, cursos iniciados).</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.3 Crédito en Plataforma.</h3>
            <p>Transcurridos siete (7) días, o cuando el uso de la plataforma sea sustancial, Koko podrá ofrecer exclusivamente crédito para renovación o cambio de plan, sin reembolso monetario.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.4 No Reembolsable.</h3>
            <p>No se otorgarán reembolsos después de treinta (30) días del pago, ni cuando se haya hecho uso intensivo de los recursos (ejecuciones ilimitadas, mentorías agendadas, o contenido descargado).</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.5 Prevención de Abuso.</h3>
            <p>Koko se reserva el derecho de denegar solicitudes de reembolso cuando detecte patrones de abuso. Se considerará abuso la solicitud de más de dos (2) reembolsos en un período de noventa (90) días.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.6 Procesamiento.</h3>
            <p>Las solicitudes de reembolso se procesarán en un plazo máximo de diez (10) días hábiles. El reembolso se realizará a través del mismo medio de pago utilizado en la compra, cuando la pasarela lo permita.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">7. Licencia.</h2>
            <p>Se concede al usuario licencia limitada, personal, no exclusiva, revocable e intransferible para usar la plataforma conforme estos Términos.</p>
            <p>No se concede derecho alguno sobre propiedad intelectual de Koko.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">8. Conductas Prohibidas.</h2>
            <p>El usuario se abstendrá de:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>copiar o redistribuir contenidos;</li>
              <li>compartir cuentas;</li>
              <li>intentar vulnerar seguridad;</li>
              <li>abusar de sandboxes o recursos computacionales;</li>
              <li>realizar scraping, ingeniería inversa o uso automatizado no autorizado;</li>
              <li>usar el servicio para actividades ilícitas.</li>
            </ul>
            <p>Koko podrá suspender acceso inmediatamente por incumplimiento.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">9. Laboratorios y Sandboxes.</h2>
            <p>Los entornos de ejecución están sujetos a cuotas, límites, restricciones técnicas y controles de seguridad.</p>
            <p>Koko podrá limitar, suspender o terminar acceso a dichos recursos en caso de abuso.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">10. Propiedad Intelectual.</h2>
            <p>Todos los derechos sobre la plataforma, contenidos, software, materiales, diseño y marcas pertenecen a Koko o sus licenciantes.</p>
            <p>Queda prohibido reproducir, revender o explotar dichos activos sin autorización.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">11. Disponibilidad.</h2>
            <p>Koko hará esfuerzos comercialmente razonables para mantener el servicio disponible, sin garantizar continuidad absoluta.</p>
            <p>Puede haber mantenimiento, interrupciones o fallos.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">12. Descargos.</h2>
            <p>El servicio se provee “tal cual” y “según disponibilidad”.</p>
            <p>En la máxima medida permitida por ley, Koko excluye garantías implícitas.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">13. Limitación de Responsabilidad.</h2>
            <p>En ningún caso Koko será responsable por daños indirectos, incidentales, lucro cesante o pérdida de datos derivados del uso del servicio.</p>
            <p>La responsabilidad total de Koko no excederá el monto pagado por el usuario en los últimos doce (12) meses.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">14. Terminación.</h2>
            <p>Koko podrá suspender o terminar acceso por violación de estos Términos.</p>
            <p>Las disposiciones sobre pagos, responsabilidad, propiedad intelectual y confidencialidad sobrevivirán a la terminación.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">15. Cambios.</h2>
            <p>Koko podrá modificar estos Términos.</p>
            <p>La continuación en el uso del servicio implica aceptación de cambios.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">16. Analitica del Sitio.</h2>
            <p>Koko utiliza Plausible Analytics auto-alojado para medir el trafico en sus paginas publicas. Esta herramienta no utiliza cookies, no recolecta datos personales ni informacion de identificacion personal (PII), y opera exclusivamente en servidores propios. Para mas informacion, consulte nuestra Politica de Privacidad.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">17. Ley Aplicable.</h2>
            <p>Estos Términos se rigen por las leyes de Colombia.</p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
};

export default Terms;
