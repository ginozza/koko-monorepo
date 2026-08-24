import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";

const Privacy = () => {
  return (
    <div className="min-h-screen bg-parchment force-light">
      <LandingHeader />
      <main className="container mx-auto px-4 py-20 max-w-4xl">
        <div className="mb-10 rounded-2xl border border-cream-border bg-ivory px-6 py-8 shadow-sm md:px-8">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-terracotta">POLÍTICA DE PRIVACIDAD</p>
          <h1 className="text-4xl font-serif font-bold text-foreground">POLÍTICA DE TRATAMIENTO DE DATOS PERSONALES DE KOKO</h1>
          <p className="mt-4 text-sm text-warm-gray">Versión 2026-08-v1 · Última actualización: 9 de agosto de 2026</p>
        </div>

        <div className="prose prose-slate max-w-none text-warm-gray space-y-6">
          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">I. Identificación del Responsable del Tratamiento.</h2>
            <p><strong>Nombre o razón social:</strong> Juan Manuel Simancas Martínez (persona natural comerciante)</p>
            <p><strong>NIT:</strong> REDACTED_NIT</p>
            <p><strong>Dirección física:</strong> REDACTED_ADDRESS</p>
            <p><strong>Correo electrónico:</strong> REDACTED_EMAIL</p>
            <p><strong>Teléfono:</strong> REDACTED_PHONE</p>
            <p><strong>Sitio web:</strong> https://kokoacademy.xyz</p>
            <p>Koko actúa como <strong>Responsable del Tratamiento</strong> de los datos personales recolectados a través de la plataforma.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">II. Objeto.</h2>
            <p>Esta Política regula la recolección, almacenamiento, uso, circulación, protección y supresión de datos personales tratados por Koko, en cumplimiento de la Ley 1581 de 2012 y el Decreto 1074 de 2015.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">III. Ámbito de Aplicación.</h2>
            <p>Esta Política aplica a todos los datos personales recolectados a través del sitio web kokoacademy.xyz, sus subdominios, APIs y cualquier otro medio de interacción con la plataforma Koko.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">IV. Marco Normativo.</h2>
            <p>Esta Política se interpreta conforme a:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Constitución Política de Colombia, artículo 15.</li>
              <li>Ley 1581 de 2012 — Régimen General de Protección de Datos Personales.</li>
              <li>Decreto 1074 de 2015 — Decreto Único Reglamentario del Sector Comercio, Industria y Turismo.</li>
              <li>Ley 1480 de 2011 — Estatuto del Consumidor.</li>
              <li>Circulares y resoluciones aplicables de la Superintendencia de Industria y Comercio (SIC).</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">V. Principios.</h2>
            <p>El tratamiento de datos personales en Koko se rige por los principios de legalidad, finalidad, libertad, veracidad, transparencia, acceso y circulación restringida, seguridad y confidencialidad, conforme al artículo 4 de la Ley 1581 de 2012.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">VI. Datos Personales Tratados y sus Finalidades.</h2>
            <p>Koko trata las siguientes categorías de datos personales, vinculadas a su finalidad específica:</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.1 Datos de registro y cuenta.</h3>
            <p>Email, nombre, username, fecha de nacimiento, contraseña (hasheada con bcrypt), foto de perfil seleccionada. <strong>Finalidad:</strong> crear y gestionar la cuenta, autenticar al usuario, verificar mayoría de edad (18+), enviar comunicaciones del servicio.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.2 Datos de perfil.</h3>
            <p>Universidad, biografía, enlaces personales. <strong>Finalidad:</strong> personalizar el perfil público del usuario dentro de la plataforma.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.3 Datos de progreso académico.</h3>
            <p>XP global y por dominio, nivel, racha, logros, cursos inscritos, avance por curso, ejercicios completados, puntuaciones, perfil de aprendizaje (teoría, código, persistencia, profundidad, velocidad, consistencia). <strong>Finalidad:</strong> gamificación, personalización de la experiencia, visualización de progreso, recomendación de contenido.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.4 Datos de comunidad.</h3>
            <p>Posts, respuestas y reportes en el foro. <strong>Finalidad:</strong> moderar la comunidad, garantizar cumplimiento de normas de conducta, preservar integridad de discusiones.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.5 Datos de mentorías.</h3>
            <p>Sesiones agendadas, asistencia, historial de reservas. <strong>Finalidad:</strong> coordinar sesiones de mentoría, enviar recordatorios, gestionar disponibilidad.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.6 Datos de pagos.</h3>
            <p>Referencia de transacción, ID de transacción Wompi, monto en centavos, plan adquirido, estado del pago, tipo de pago, ID de fuente de pago tokenizada, ID de suscripción recurrente. <strong>Finalidad:</strong> procesar pagos, gestionar suscripciones, facturación, prevención de fraude, cumplimiento fiscal. Koko <strong>no almacena</strong> números de tarjeta, CVV, fechas de vencimiento ni nombres en la tarjeta. Estos datos son procesados exclusivamente por Wompi.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.7 Datos de uso y técnicos.</h3>
            <p>Dirección IP, logs de acceso, tasa de uso de API, acciones de auditoría. <strong>Finalidad:</strong> seguridad, prevención de fraude, diagnóstico técnico, cumplimiento legal.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">6.8 Datos analíticos anónimos.</h3>
            <p>Páginas visitadas, referrer, tipo de dispositivo, país aproximado (IP anonimizada). Recolectados mediante Plausible Analytics autoalojado. Estos datos <strong>no constituyen datos personales</strong> pues no permiten identificar individuos. <strong>Finalidad:</strong> analítica de tráfico en páginas públicas.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">VII. Perfilado Automatizado.</h2>
            <p>Koko procesa automáticamente la actividad del usuario para generar:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li><strong>Perfil de habilidades (Skill Hexagon):</strong> métricas de teoría, código, persistencia, profundidad, velocidad y consistencia calculadas a partir de ejercicios, quizzes y laboratorios.</li>
              <li><strong>Nivel y XP:</strong> gamificación basada en actividad y progreso.</li>
              <li><strong>Rachas:</strong> días consecutivos de actividad.</li>
            </ul>
            <p>Estos perfiles son <strong>exclusivamente informativos y de gamificación</strong>. No se utilizan para tomar decisiones legales, financieras, laborales o que afecten derechos fundamentales. No determinan acceso a contenidos, precios ni certificaciones. El usuario puede solicitar revisión humana de cualquier aspecto de su perfil automatizado.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">VIII. Transferencia y Transmisión Internacional de Datos.</h2>
            <p>Koko utiliza los siguientes proveedores que pueden procesar datos fuera de Colombia. Koko actúa como <strong>Responsable del Tratamiento</strong> y dichos proveedores actúan como <strong>Encargados del Tratamiento</strong> bajo instrucción de Koko:</p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border border-cream-border rounded-lg overflow-hidden">
                <thead className="bg-background/50">
                  <tr>
                    <th className="text-left p-2 font-semibold">Encargado</th>
                    <th className="text-left p-2 font-semibold">País</th>
                    <th className="text-left p-2 font-semibold">Finalidad</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td className="p-2 border-t border-cream-border">Amazon Web Services (AWS)</td><td className="p-2 border-t border-cream-border">EE.UU.</td><td className="p-2 border-t border-cream-border">Infraestructura (EC2), base de datos (RDS)</td></tr>
                  <tr><td className="p-2 border-t border-cream-border">Amazon SES</td><td className="p-2 border-t border-cream-border">EE.UU.</td><td className="p-2 border-t border-cream-border">Envío de correos transaccionales</td></tr>
                  <tr><td className="p-2 border-t border-cream-border">Wompi (Bancolombia)</td><td className="p-2 border-t border-cream-border">Colombia</td><td className="p-2 border-t border-cream-border">Procesamiento de pagos</td></tr>
                  <tr><td className="p-2 border-t border-cream-border">Google OAuth</td><td className="p-2 border-t border-cream-border">EE.UU.</td><td className="p-2 border-t border-cream-border">Autenticación (solo si el usuario elige este método)</td></tr>
                </tbody>
              </table>
            </div>
            <p className="mt-4">Koko exige a todos sus encargados el cumplimiento de estándares de protección equivalentes a los exigidos por la ley colombiana, incluyendo cláusulas contractuales estándar y evaluaciones de seguridad. Al registrarse, el usuario autoriza expresamente esta transferencia internacional en los términos aquí descritos.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">IX. Mecanismo de Autorización.</h2>
            <p>La autorización para el tratamiento de datos personales se obtiene de forma <strong>previa, expresa e informada</strong> mediante un checkbox independiente no pre-marcado durante el registro, donde el usuario declara:</p>
            <p className="bg-background/50 p-3 rounded-lg italic">"Autorizo el tratamiento de mis datos personales conforme a la Política de Tratamiento de Datos Personales de Koko."</p>
            <p>Koko conserva evidencia de esta autorización: versión de la política aceptada, fecha y hora exacta de aceptación. La autorización tendrá una vigencia igual al tiempo de duración de la relación del usuario con Koko, o hasta que el titular solicite la supresión de sus datos, lo que ocurra primero.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">X. Derechos del Titular y Procedimiento para Ejercerlos.</h2>
            <p>El titular de los datos personales tiene los siguientes derechos conforme a la Ley 1581 de 2012:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Conocer, actualizar y rectificar sus datos personales.</li>
              <li>Solicitar prueba de la autorización otorgada.</li>
              <li>Ser informado sobre el uso dado a sus datos.</li>
              <li>Revocar la autorización y/o solicitar la supresión del dato cuando sea procedente.</li>
              <li>Acceder en forma gratuita a sus datos personales.</li>
              <li>Presentar quejas ante la Superintendencia de Industria y Comercio (SIC).</li>
            </ul>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">10.1 Procedimiento para Consultas.</h3>
            <p>Las consultas serán atendidas en un término máximo de <strong>diez (10) días hábiles</strong> contados desde la fecha de recibo. Cuando no fuere posible atender la consulta dentro de dicho término, se informará al interesado expresando los motivos de la demora y señalando la fecha en que se atenderá, que no podrá superar los cinco (5) días hábiles siguientes al vencimiento del primer término.</p>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">10.2 Procedimiento para Reclamos.</h3>
            <p>Los reclamos se tramitarán bajo las siguientes reglas:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>El reclamo se formulará mediante solicitud dirigida a Koko, con la identificación del titular, la descripción de los hechos que dan lugar al reclamo, la dirección de notificación, y los documentos que se quiera hacer valer.</li>
              <li>Si el reclamo resulta incompleto, Koko requerirá al interesado dentro de los cinco (5) días siguientes a la recepción para que subsane las fallas. Transcurridos dos (2) meses desde la fecha del requerimiento sin que el solicitante presente la información requerida, se entenderá que ha desistido del reclamo.</li>
              <li>El término máximo para atender el reclamo será de <strong>quince (15) días hábiles</strong> contados a partir del día siguiente a la fecha de su recibo o del día siguiente al vencimiento del término para subsanar.</li>
            </ul>

            <h3 className="text-lg font-serif font-semibold text-foreground mt-4 mb-2">10.3 Medios para ejercer los derechos.</h3>
            <p>Las consultas y reclamos deben dirigirse a: <a href="mailto:REDACTED_EMAIL" className="text-terracotta underline underline-offset-2 hover:text-terracotta-hover">REDACTED_EMAIL</a></p>
            <p>La solicitud debe incluir: (i) nombre completo del titular, (ii) correo electrónico asociado a la cuenta Koko, (iii) descripción clara del derecho que desea ejercer, (iv) documentos o evidencia que soporten la solicitud si aplica.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XI. Datos de Menores de Edad.</h2>
            <p>Koko está dirigido <strong>exclusivamente a personas mayores de dieciocho (18) años</strong>. Durante el registro se solicita la fecha de nacimiento para verificar el cumplimiento de este requisito. Koko no permite deliberadamente la creación de cuentas por personas menores de 18 años. Si Koko tiene conocimiento de que se ha creado una cuenta perteneciente a una persona menor de edad, adoptará las medidas correspondientes, incluyendo la suspensión de la cuenta y la eliminación de los datos personales cuando legalmente proceda.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XII. Cookies y Tecnologías de Rastreo.</h2>
            <p>Koko utiliza exclusivamente las siguientes cookies propias (first-party), esenciales para el funcionamiento seguro de la plataforma:</p>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border border-cream-border rounded-lg overflow-hidden">
                <thead className="bg-background/50">
                  <tr>
                    <th className="text-left p-2 font-semibold">Cookie</th>
                    <th className="text-left p-2 font-semibold">Propósito</th>
                    <th className="text-left p-2 font-semibold">Duración</th>
                    <th className="text-left p-2 font-semibold">Atributos</th>
                  </tr>
                </thead>
                <tbody>
                  <tr><td className="p-2 border-t border-cream-border font-mono text-xs">__Host-bn_session</td><td className="p-2 border-t border-cream-border">Sesión autenticada (token JWT)</td><td className="p-2 border-t border-cream-border">24 horas</td><td className="p-2 border-t border-cream-border">HttpOnly, Secure, SameSite=Strict</td></tr>
                  <tr><td className="p-2 border-t border-cream-border font-mono text-xs">__Host-csrf_token</td><td className="p-2 border-t border-cream-border">Protección CSRF</td><td className="p-2 border-t border-cream-border">24 horas</td><td className="p-2 border-t border-cream-border">Secure, SameSite=Strict</td></tr>
                </tbody>
              </table>
            </div>
            <p className="mt-4">Koko <strong>no utiliza cookies de publicidad, de rastreo de terceros ni de preferencias</strong>. El usuario puede configurar su navegador para rechazar o eliminar cookies. En la mayoría de navegadores esto se hace en: Configuración → Privacidad y seguridad → Cookies. Rechazar las cookies de sesión impedirá iniciar sesión en la plataforma.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XIII. Conservación y Eliminación de Datos.</h2>
            <p>Koko conserva los datos personales mientras la cuenta esté activa. Al solicitar la eliminación de la cuenta:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Se marca la cuenta para eliminación y se inicia un <strong>período de gracia de treinta (30) días</strong>. Si el usuario no inicia sesión durante ese período, los datos de perfil, progreso y actividad se eliminarán permanentemente.</li>
              <li>Si el usuario inicia sesión, la solicitud de eliminación se cancela automáticamente.</li>
              <li>El contenido en la comunidad (posts, respuestas) podrá ser anonimizado para preservar la integridad de las discusiones.</li>
              <li>Los registros de transacciones de pago se conservan por el plazo necesario para cumplir obligaciones fiscales y contables.</li>
              <li>Los registros de auditoría y seguridad se conservan por un período máximo de un (1) año.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XIV. Analítica Web.</h2>
            <p>Koko utiliza <strong>Plausible Analytics</strong>, una herramienta de código abierto autoalojada en servidores propios, para medir el tráfico exclusivamente en las páginas públicas del sitio (landing, precios, documentación).</p>
            <p>Plausible no utiliza cookies de rastreo, no realiza fingerprinting, no almacena direcciones IP completas, y no permite la identificación individual de visitantes. Los datos se almacenan exclusivamente en servidores de Koko y no se comparten con terceros. Las páginas internas de la plataforma (dashboard, cursos, perfil) no incluyen este tracking.</p>
            <p>Al estar autoalojado y no utilizar cookies, Plausible no requiere un mecanismo de opt-out. Los usuarios que deseen excluirse pueden activar "Do Not Track" en su navegador.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XV. Seguridad de los Datos e Incidentes.</h2>
            <p>Koko implementa medidas técnicas, organizativas y administrativas para proteger los datos personales, incluyendo: cifrado de contraseñas (bcrypt, factor 12), comunicaciones TLS/HTTPS, autenticación JWT con caducidad de 24 horas, protección CSRF (double-submit cookie), rate limiting, contenedores de ejecución aislados sin acceso a red, y monitoreo de actividad sospechosa.</p>
            <p>En caso de incidente de seguridad que comprometa datos personales, Koko notificará a los titulares afectados en un plazo máximo de <strong>setenta y dos (72) horas</strong> desde su detección, informando la naturaleza del incidente, los datos comprometidos, las medidas correctivas adoptadas y las recomendaciones para el titular. La SIC será notificada en los términos que establezca la regulación aplicable.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XVI. Vigencia y Modificaciones.</h2>
            <p>Esta Política rige a partir del 9 de agosto de 2026. La autorización para el tratamiento de datos personales tendrá una vigencia igual al tiempo de duración de la relación del titular con Koko, o hasta que el titular solicite la supresión de sus datos y esta proceda legalmente. Koko podrá modificar esta Política en cualquier momento. Las modificaciones se notificarán por correo electrónico a los usuarios registrados y se publicarán en esta página con la fecha de última actualización.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XVII. Registro Nacional de Bases de Datos.</h2>
            <p>Koko se compromete a inscribir sus bases de datos en el Registro Nacional de Bases de Datos (RNBD) ante la Superintendencia de Industria y Comercio, conforme a lo establecido en el Decreto 1074 de 2015 y la Circular Única de la SIC.</p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
};

export default Privacy;
