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
            <p>Al contratar un plan pago, el usuario acepta los cargos aplicables y su periodicidad. Los precios se muestran en pesos colombianos (COP) e incluyen los impuestos aplicables cuando corresponda.</p>
            <p>Las suscripciones se renuevan automáticamente al final de cada período (mensual o anual), salvo que el usuario cancele la renovación automática antes del siguiente cobro. La cancelación de la renovación se puede realizar desde la sección de Membresía en el perfil del usuario.</p>
            <p>Al iniciar el pago, el usuario declara expresamente que solicita el inicio inmediato de la prestación del servicio digital contratado y reconoce que, una vez iniciada la prestación con su consentimiento expreso, el derecho legal de retracto podrá no ser aplicable conforme a la legislación colombiana.</p>
            <p>Los precios pueden modificarse prospectivamente mediante notificación con al menos quince (15) días calendario de anticipación al correo electrónico registrado por el usuario.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">6. Derecho de Retracto, Reembolsos y Cancelaciones.</h2>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.1 Derecho Legal de Retracto.</h3>
            <p>De conformidad con el artículo 47 de la Ley 1480 de 2011 (Estatuto del Consumidor), el usuario tiene derecho a ejercer el retracto dentro de los cinco (5) días hábiles siguientes a la confirmación del pago, siempre que no haya iniciado el uso del servicio digital contratado. El derecho de retracto no requiere justificación ni asume penalidad alguna para el consumidor.</p>
            <p>No obstante, de acuerdo con las excepciones legales aplicables, el derecho de retracto no procederá cuando el usuario haya solicitado y consentido expresamente el inicio inmediato de la prestación del servicio digital, como ocurre al aceptar los términos durante el proceso de pago de Koko.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.2 Política Comercial de Reembolso de Koko.</h3>
            <p>Adicionalmente a los derechos legales del consumidor, Koko ofrece de manera voluntaria la siguiente política comercial de reembolsos:</p>
            <p>Durante los primeros siete (7) días calendario desde la confirmación del pago, el usuario podrá solicitar el reembolso total de su suscripción, siempre que no haya hecho uso sustancial de los recursos de la plataforma. Se considera uso sustancial: haber ejecutado más de tres (3) ejercicios en el sandbox, haber agendado una o más mentorías, o haber completado más de un módulo de cualquier curso. Koko reembolsará el 100% del valor pagado, asumiendo el costo de la comisión de la pasarela de pago.</p>
            <p>Entre los siete (7) y treinta (30) días calendario desde el pago, el usuario podrá solicitar crédito en plataforma para renovación o cambio de plan, sin reembolso monetario.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.3 Exclusiones.</h3>
            <p>No se otorgarán reembolsos ni crédito después de treinta (30) días del pago. Tampoco se otorgarán cuando se haya hecho uso intensivo de los recursos (ejecuciones ilimitadas, múltiples mentorías agendadas, o descarga masiva de contenido).</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.4 Cancelación de Renovación.</h3>
            <p>El usuario puede cancelar la renovación automática de su suscripción en cualquier momento desde la sección de Membresía de su perfil. La cancelación de la renovación no afecta el acceso al servicio durante el período ya pagado. No hay penalizaciones ni cargos por cancelación de renovación.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.5 Prevención de Abuso.</h3>
            <p>Koko se reserva el derecho de denegar solicitudes de reembolso cuando detecte patrones de abuso. Se considerará abuso la solicitud de más de dos (2) reembolsos en un período de noventa (90) días.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.6 Procesamiento.</h3>
            <p>Las solicitudes de reembolso se procesarán en un plazo máximo de quince (15) días calendario. El reembolso se realizará a través del mismo medio de pago utilizado en la compra, cuando la pasarela lo permita.</p>
            <p>Las solicitudes deben enviarse a <a href="mailto:soporte@kokoacademy.xyz" className="text-terracotta underline underline-offset-2 hover:text-terracotta-hover">soporte@kokoacademy.xyz</a> incluyendo el correo asociado a la cuenta y la referencia de la transacción.</p>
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
