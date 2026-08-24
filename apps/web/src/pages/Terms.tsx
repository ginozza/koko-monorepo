import { Link } from "react-router-dom";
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
          <p className="mt-4 text-sm text-warm-gray">Versión 2026-08-v1 · Última actualización: 9 de agosto de 2026</p>
        </div>

        <div className="prose prose-slate max-w-none text-warm-gray space-y-6">
          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">1. Aceptación y Vinculación.</h2>
            <p>Al acceder, registrarse o utilizar Koko, el usuario acepta quedar obligado por estos Términos y Condiciones. El uso de Koko también se rige por nuestra <Link to="/privacy" className="text-terracotta underline underline-offset-2 hover:text-terracotta-hover">Política de Tratamiento de Datos Personales</Link>, la cual forma parte integral de la relación contractual entre el usuario y Koko.</p>
            <p>Si no está de acuerdo con estos Términos o con la Política de Tratamiento de Datos Personales, deberá abstenerse de utilizar la plataforma.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">2. Definiciones.</h2>
            <p><strong>Plataforma:</strong> el sitio web kokoacademy.xyz, sus subdominios, APIs, y todos los servicios asociados.</p>
            <p><strong>Usuario:</strong> toda persona natural mayor de edad que se registra y utiliza la plataforma.</p>
            <p><strong>Contenido:</strong> materiales educativos, ejercicios, quizzes, laboratorios, videos, textos y cualquier otro recurso disponible en la plataforma.</p>
            <p><strong>Monitor:</strong> instructor o mentor autorizado por Koko para impartir mentorías en vivo.</p>
            <p><strong>Suscripción:</strong> contrato de acceso a la plataforma mediante un plan de pago recurrente.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">3. Servicio.</h2>
            <p>Koko ofrece acceso a herramientas educativas digitales, incluyendo contenidos, laboratorios, ejercicios interactivos, comunidad, mentorías en vivo y servicios asociados.</p>
            <p>Koko es una plataforma tecnológica educativa y no constituye una institución universitaria ni reemplaza programas académicos oficiales. No se garantiza resultado académico específico alguno.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">4. Elegibilidad y Registro.</h2>
            <p><strong>Koko está dirigido exclusivamente a personas de dieciocho (18) años o más.</strong> Durante el registro se solicita la fecha de nacimiento con el fin de verificar el cumplimiento de este requisito. Koko no permite deliberadamente la creación de cuentas por menores de edad. Si Koko tiene conocimiento de una cuenta creada por un menor, adoptará las medidas correspondientes.</p>
            <p>El usuario declara que toda la información proporcionada durante el registro es veraz, completa y actualizada. Es responsable de mantener la confidencialidad de sus credenciales y de toda actividad bajo su cuenta. Koko podrá suspender cuentas por fraude, abuso, uso indebido, información falsa o violación de estos Términos.</p>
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
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">8. Conductas Prohibidas y Reglas de Comunidad.</h2>
            <p>El usuario se abstendrá de:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Copiar, redistribuir, revender o reproducir contenidos de la plataforma sin autorización.</li>
              <li>Compartir credenciales de acceso o cuentas entre múltiples personas.</li>
              <li>Intentar vulnerar la seguridad de la plataforma, realizar ingeniería inversa, scraping o acceso automatizado no autorizado.</li>
              <li>Abusar de los sandboxes o recursos computacionales, incluyendo minería de criptomonedas, ataques de denegación de servicio o ejecución de código malicioso.</li>
              <li>Ejecutar en el sandbox código que contenga datos personales de terceros sin autorización.</li>
              <li>Publicar contenido ilegal, difamatorio, obsceno, discriminatorio, acosador o que incite a la violencia en la comunidad.</li>
              <li>Suplantar la identidad de otras personas, incluyendo monitores, administradores o miembros del equipo de Koko.</li>
              <li>Utilizar la plataforma para actividades ilícitas o no relacionadas con el aprendizaje académico.</li>
            </ul>
            <p>Koko se reserva el derecho de moderar, editar o eliminar contenido publicado por los usuarios que viole estas reglas, así como suspender o terminar el acceso de manera inmediata. Los usuarios pueden reportar contenido inapropiado a través de la funcionalidad de reportes de la plataforma.</p>
            <p>Al publicar contenido en la comunidad (posts, respuestas, comentarios), el usuario concede a Koko una licencia no exclusiva, gratuita, mundial y perpetua para mostrar, distribuir y conservar dicho contenido en la plataforma. En caso de eliminación de cuenta, Koko podrá anonimizar el contenido en lugar de eliminarlo para preservar la integridad de las discusiones.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">9. Mentorías en Vivo.</h2>
            <p>Las mentorías son sesiones en vivo impartidas por monitores autorizados a través de plataformas externas (Google Meet, Zoom, Teams u otras). Las siguientes reglas aplican:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Agendamiento:</strong> usuarios con Plan Pro o Plus pueden agendar mentorías sin costo adicional, sujeto a disponibilidad. Usuarios con Plan Base deben pagar el precio por asiento definido por el monitor.</li>
              <li><strong>Cancelación por el usuario:</strong> el usuario puede cancelar su reserva sin penalización. Se recomienda hacerlo con al menos 24 horas de anticipación para liberar el cupo.</li>
              <li><strong>Cancelación por el monitor:</strong> si un monitor cancela una sesión, los usuarios agendados serán notificados. Si la sesión era de pago, se gestionará el reembolso correspondiente.</li>
              <li><strong>Inasistencia:</strong> Koko no garantiza reembolso por inasistencia del usuario a una sesión agendada y pagada.</li>
              <li><strong>Grabaciones:</strong> las sesiones pueden ser grabadas a discreción del monitor. La grabación estará disponible en la plataforma para los usuarios con acceso a ese curso o sesión. Las grabaciones pueden contener datos personales de los participantes (voz, imagen). El usuario acepta esta posibilidad al unirse a una sesión.</li>
              <li><strong>Comportamiento:</strong> durante las mentorías el usuario debe mantener un comportamiento respetuoso y académico. Los monitores pueden expulsar a participantes que incumplan estas normas.</li>
              <li><strong>Contenido de mentorías:</strong> las opiniones expresadas por los monitores son propias y no representan necesariamente la posición de Koko.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">10. Laboratorios y Sandboxes.</h2>
            <p>Los entornos de ejecución de código están sujetos a cuotas según el plan contratado, límites de recursos (memoria, CPU, tiempo de ejecución), restricciones técnicas y controles de seguridad. Koko podrá limitar, suspender o terminar el acceso a dichos recursos en caso de abuso, uso excesivo o violación de las reglas de conducta.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">11. Propiedad Intelectual.</h2>
            <p>Todos los derechos sobre la plataforma, contenidos, software, materiales educativos, diseño, marcas y logotipos pertenecen a Koko o sus licenciantes. Queda prohibido reproducir, distribuir, modificar, revender o explotar dichos activos sin autorización previa y por escrito.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">12. Disponibilidad y Mantenimiento.</h2>
            <p>Koko realizará esfuerzos comercialmente razonables para mantener el servicio disponible, sin garantizar continuidad absoluta. El servicio podrá ser interrumpido por mantenimiento programado, actualizaciones, fallos técnicos o causas de fuerza mayor.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">13. Descargo de Garantías.</h2>
            <p>El servicio se provee "tal cual" y "según disponibilidad", sin garantías de ningún tipo, expresas o implícitas. En la medida permitida por la legislación aplicable, Koko excluye toda garantía implícita, incluyendo comerciabilidad, adecuación para un propósito particular y no infracción.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">14. Limitación de Responsabilidad.</h2>
            <p>En la medida permitida por la legislación aplicable, Koko no será responsable por daños indirectos, incidentales, especiales, consecuentes o punitivos, ni por lucro cesante, pérdida de datos, pérdida de uso, o interrupción del servicio derivados del uso o la imposibilidad de uso de la plataforma.</p>
            <p>La responsabilidad total de Koko frente a cualquier reclamación relacionada con el servicio no excederá el monto total pagado por el usuario a Koko en los doce (12) meses inmediatamente anteriores al hecho que dio lugar a la reclamación. Las limitaciones de esta cláusula no aplicarán en los casos en que la ley prohíba expresamente limitar o excluir la responsabilidad.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">15. Terminación.</h2>
            <p>Koko podrá suspender o terminar el acceso de un usuario por violación de estos Términos, sin perjuicio de las demás acciones legales que puedan corresponder. El usuario podrá terminar su cuenta en cualquier momento desde la configuración de su perfil. Las disposiciones sobre pagos, propiedad intelectual, limitación de responsabilidad, ley aplicable y confidencialidad sobrevivirán a la terminación.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">16. Notificaciones.</h2>
            <p>Todas las notificaciones de Koko al usuario se realizarán al correo electrónico registrado en la cuenta. El usuario acepta este medio como válido para cualquier comunicación relacionada con el servicio, incluyendo modificaciones a los Términos, cambios de precio, avisos de seguridad e información sobre su cuenta. Las notificaciones del usuario a Koko deberán dirigirse a <a href="mailto:soporte@kokoacademy.xyz" className="text-terracotta underline underline-offset-2 hover:text-terracotta-hover">soporte@kokoacademy.xyz</a>.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">17. Cesión.</h2>
            <p>El usuario no podrá ceder ni transferir sus derechos u obligaciones bajo estos Términos sin el consentimiento previo y por escrito de Koko. Koko podrá ceder estos Términos o cualquier derecho u obligación en ellos contenido sin necesidad de consentimiento del usuario, en el marco de una reorganización corporativa, fusión, adquisición o venta de activos.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">18. Fuerza Mayor.</h2>
            <p>Koko no será responsable por el incumplimiento de sus obligaciones cuando este se deba a causas de fuerza mayor o caso fortuito, incluyendo pero sin limitarse a: desastres naturales, actos de gobierno, guerras, terrorismo, disturbios civiles, incendios, inundaciones, fallos en infraestructura de Internet, cortes de energía eléctrica, ataques cibernéticos de gran escala, o cualquier otra circunstancia fuera del control razonable de Koko.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">19. Modificaciones a los Términos.</h2>
            <p>Koko podrá modificar estos Términos en cualquier momento. Las modificaciones sustanciales serán notificadas a los usuarios por correo electrónico con al menos quince (15) días calendario de anticipación. Las modificaciones no sustanciales entrarán en vigor al ser publicadas en esta página. La continuación en el uso de la plataforma después de la entrada en vigor de los cambios constituye aceptación de los mismos.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">20. Divisibilidad.</h2>
            <p>Si cualquier disposición de estos Términos fuera declarada nula, inválida o ineficaz por autoridad judicial competente, dicha disposición se tendrá por no escrita y las restantes conservarán plena validez y eficacia. La disposición inválida será reemplazada por una disposición válida que se aproxime en la mayor medida posible a la intención económica y jurídica de la disposición original.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">21. No Renuncia.</h2>
            <p>La falta de ejercicio por parte de Koko de cualquier derecho o disposición de estos Términos no constituirá una renuncia a dicho derecho o disposición. Cualquier renuncia deberá ser expresa y por escrito.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">22. Ley Aplicable y Jurisdicción.</h2>
            <p>Estos Términos se rigen por las leyes de la República de Colombia. Cualquier controversia derivada de estos Términos, su interpretación, ejecución o terminación será sometida a la jurisdicción de los jueces de la República de Colombia. Para todos los efectos contractuales, se fija como domicilio la ciudad de Santa Marta, Magdalena, Colombia.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">23. Contacto.</h2>
            <p>Para cualquier consulta, soporte o notificación relacionada con estos Términos, el usuario puede contactar a Koko a través de: <a href="mailto:soporte@kokoacademy.xyz" className="text-terracotta underline underline-offset-2 hover:text-terracotta-hover">soporte@kokoacademy.xyz</a>.</p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
};

export default Terms;
