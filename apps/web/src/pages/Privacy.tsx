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
          <p className="mt-4 text-sm text-warm-gray">Última actualización: 3 de junio de 2026</p>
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
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">III. Ámbito de Aplicación.</h2>
            <p>Esta Política aplica a todos los datos personales recolectados a través de la plataforma Koko, incluyendo el sitio web, aplicaciones móviles, APIs y cualquier otro medio de interacción con el servicio.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">IV. Marco Normativo.</h2>
            <p>Esta Política se interpreta conforme:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Constitución Política de Colombia.</li>
              <li>Ley 1581 de 2012.</li>
              <li>Decreto 1074 de 2015.</li>
              <li>Normativa aplicable emitida por la Superintendencia de Industria y Comercio.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">V. Principios.</h2>
            <p>El tratamiento se rige por los principios de legalidad, finalidad, libertad, veracidad, transparencia, acceso restringido, seguridad y confidencialidad.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">VI. Datos Tratados.</h2>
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
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">VII. Datos de Comportamiento y Perfilado Automatizado.</h2>
            <p>Koko utiliza algoritmos para procesar los datos de actividad del usuario y generar:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Perfil de habilidades (Skill Hexagon): calculado a partir del desempeño en ejercicios, laboratorios y quizzes en seis dimensiones técnicas.</li>
              <li>Nivel y experiencia (XP): sistema de gamificación que refleja la actividad y progreso del usuario.</li>
              <li>Rachas (Streaks): conteo de días consecutivos de actividad.</li>
            </ul>
            <p>Estos perfiles se generan automáticamente y son visibles para el usuario en su perfil. El usuario puede solicitar revisión humana de cualquier decisión automatizada que afecte significativamente su experiencia en la plataforma.</p>
            <p>No se utilizan estos perfiles para tomar decisiones legales, financieras o que afecten derechos fundamentales del usuario.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">VIII. Transferencia Internacional de Datos.</h2>
            <p>Para la operación técnica de la plataforma, Koko utiliza proveedores de infraestructura que pueden almacenar y procesar datos fuera de Colombia. Estos proveedores incluyen:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Servicios de base de datos y almacenamiento (ubicados en Estados Unidos)</li>
              <li>Servicios de envío de correo electrónico transaccional (ubicados en Estados Unidos)</li>
              <li>Servicios de almacenamiento de video (ubicados en Estados Unidos o Europa)</li>
              <li>Servicios de procesamiento de pagos (ubicados en Colombia)</li>
            </ul>
            <p>Koko se asegura de que estos proveedores ofrezcan niveles adecuados de protección de datos mediante cláusulas contractuales estándar y evaluaciones de seguridad. Al utilizar la plataforma, el usuario autoriza expresamente esta transferencia internacional de sus datos personales bajo los términos de la Ley 1581 de 2012.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">IX. Finalidades.</h2>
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
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">X. Derechos del Titular.</h2>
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
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XI. Datos de Menores de Edad.</h2>
            <p>Koko está dirigido a estudiantes universitarios y profesionales. Si bien la plataforma no está diseñada específicamente para menores de edad, reconocemos que estudiantes de pregrado pueden ser menores de 18 años.</p>
            <p>En cumplimiento de la Ley 1581 de 2012 y el Decreto 1074 de 2015, el tratamiento de datos personales de menores de edad requiere autorización de sus representantes legales. Koko no recolecta datos de menores de manera consciente sin dicho consentimiento.</p>
            <p>Si un representante legal tiene conocimiento de que un menor ha proporcionado datos sin su autorización, podrá contactarnos en privacy@koko.edu.co para ejercer sus derechos.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XII. Consultas y Reclamos.</h2>
            <p>Las consultas podrán dirigirse a privacy@koko.edu.co</p>
            <p>Se tramitarán en los plazos legales aplicables.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XIII. Cookies y Tecnologías de Rastreo.</h2>
            <p>Koko utiliza cookies esenciales para el funcionamiento de la plataforma:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Cookies de sesión: necesarias para mantener la autenticación del usuario</li>
              <li>Cookies de seguridad: utilizadas para prevenir ataques CSRF</li>
              <li>Cookies de preferencias: almacenan la preferencia de tema (claro/oscuro)</li>
            </ul>
            <p>Koko no utiliza cookies de publicidad ni de rastreo de terceros. El usuario puede configurar su navegador para rechazar cookies, aunque esto puede afectar la funcionalidad de la plataforma.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XIV. Conservación de Datos.</h2>
            <p>Koko conserva los datos personales del usuario mientras la cuenta esté activa. Al eliminar la cuenta:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Los datos de perfil, progreso, y actividad se eliminarán en un plazo de treinta (30) días</li>
              <li>Los registros de auditoría y transacciones se conservarán por el plazo legal exigido (mínimo 5 años para fines fiscales en Colombia)</li>
              <li>El contenido publicado en la comunidad (posts, respuestas) podrá ser anonimizado en lugar de eliminado para preservar la integridad de las discusiones</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XV. Datos Analiticos Anonimos.</h2>
            <p>Koko utiliza Plausible Analytics, una herramienta de codigo abierto auto-alojada, para medir el trafico en las paginas publicas del sitio (landing, precios, cursos, documentacion).</p>
            <p><strong>Plausible NO utiliza cookies, NO recolecta datos personales, y NO almacena informacion de identificacion personal (PII).</strong> Los datos recolectados son exclusivamente anonimos y agregados:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Numero de visitantes unicos (sin identificar individuos)</li>
              <li>Paginas visitadas (URL)</li>
              <li>Fuente de trafico (referrer, busqueda organica, directo)</li>
              <li>Pais de origen (mediante IP anonimizada, sin almacenar la IP completa)</li>
              <li>Tipo de dispositivo y navegador</li>
              <li>Tiempo de permanencia en la pagina</li>
            </ul>
            <p>Estos datos no se comparten con terceros, no se utilizan para publicidad, y permanecen exclusivamente en nuestros servidores. No se realiza seguimiento de usuarios entre sesiones ni entre dispositivos.</p>
            <p>Las paginas internas de la plataforma (dashboard, cursos, perfil, comunidad) NO incluyen este tracking analitico — solo las paginas publicas del sitio.</p>
          </section>

          <section>
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">XVI. Seguridad de los Datos.</h2>
            <p>Koko implementa medidas técnicas y organizativas para proteger los datos personales:</p>
            <ul className="list-disc pl-6 space-y-2">
              <li>Cifrado de contraseñas mediante bcrypt con factor de costo 12</li>
              <li>Comunicaciones seguras mediante TLS/HTTPS</li>
              <li>Autenticación mediante tokens JWT con caducidad de 24 horas</li>
              <li>Protección contra ataques CSRF</li>
              <li>Rate limiting en endpoints de autenticación</li>
              <li>Contenedores de ejecución de código aislados sin acceso a red</li>
              <li>Monitoreo de actividad sospechosa</li>
            </ul>
            <p>En caso de incidente de seguridad que afecte datos personales, Koko notificará a los titulares afectados y a la Superintendencia de Industria y Comercio en los plazos legales establecidos.</p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
};

export default Privacy;
