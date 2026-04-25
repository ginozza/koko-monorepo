import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";

const Terms = () => {
  return (
    <div className="min-h-screen bg-parchment">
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
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">6. Reembolsos.</h2>
            <p>Salvo disposición legal imperativa o política específica publicada, los pagos son en principio no reembolsables.</p>
            <p>No obstante, Koko podrá evaluar solicitudes de buena fe dentro de siete (7) días calendario desde la compra, sujeto al uso realizado.</p>
            <p>Servicios personalizados ya prestados no son reembolsables.</p>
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
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">16. Ley Aplicable.</h2>
            <p>Estos Términos se rigen por las leyes de Colombia.</p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
};

export default Terms;
