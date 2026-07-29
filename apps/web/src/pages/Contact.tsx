import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import { Mail, MapPin, Clock, Send } from "lucide-react";

const Contact = () => (
  <div className="min-h-screen bg-parchment force-light">
    <LandingHeader />
    <main className="container mx-auto px-4 md:px-8 py-16 max-w-4xl">
      <div className="mb-16 text-center">
        <h1 className="text-4xl md:text-5xl font-serif font-bold text-foreground mb-4">
          Contacto
        </h1>
        <p className="text-lg text-warm-gray max-w-xl mx-auto">
          Estamos aqui para ayudarte. Escribenos y te respondemos lo antes posible.
        </p>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <div className="space-y-6">
          <div className="flex gap-4 rounded-xl border border-cream-border bg-ivory p-5">
            <Mail className="h-6 w-6 text-terracotta flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-foreground mb-1">Correo electronico</h3>
              <a
                href="mailto:hola@kokoacademy.xyz"
                className="text-warm-gray hover:text-terracotta transition-colors"
              >
                hola@kokoacademy.xyz
              </a>
              <p className="text-sm text-warm-gray mt-2">
                Para consultas generales, soporte, propuestas institucionales o
                cualquier otra duda.
              </p>
            </div>
          </div>

          <div className="flex gap-4 rounded-xl border border-cream-border bg-ivory p-5">
            <MapPin className="h-6 w-6 text-terracotta flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-foreground mb-1">Ubicacion</h3>
              <p className="text-warm-gray">Santa Marta, Magdalena, Colombia</p>
              <p className="text-sm text-warm-gray mt-2">
                Nuestro equipo esta basado en Colombia, pero la plataforma esta
                disponible globalmente en espanol.
              </p>
            </div>
          </div>

          <div className="flex gap-4 rounded-xl border border-cream-border bg-ivory p-5">
            <Clock className="h-6 w-6 text-terracotta flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-foreground mb-1">Horario de respuesta</h3>
              <p className="text-warm-gray">
                Respondemos en un plazo de 24 a 48 horas habiles. Los usuarios
                del plan Guiado y Plus reciben atencion prioritaria.
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-cream-border bg-ivory p-8">
          <div className="flex items-center gap-2 mb-6">
            <Send className="h-5 w-5 text-terracotta" />
            <h2 className="text-xl font-serif font-bold text-foreground">Enviar mensaje</h2>
          </div>
          <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-foreground mb-1">
                Nombre
              </label>
              <input
                id="name"
                type="text"
                className="w-full rounded-lg border border-cream-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta/30"
                placeholder="Tu nombre completo"
              />
            </div>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1">
                Correo electronico
              </label>
              <input
                id="email"
                type="email"
                className="w-full rounded-lg border border-cream-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta/30"
                placeholder="tu@correo.com"
              />
            </div>
            <div>
              <label htmlFor="message" className="block text-sm font-medium text-foreground mb-1">
                Mensaje
              </label>
              <textarea
                id="message"
                rows={4}
                className="w-full rounded-lg border border-cream-border bg-background px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-terracotta/30 resize-none"
                placeholder="Escribe tu mensaje aqui..."
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-terracotta px-4 py-2.5 text-sm font-medium text-white hover:bg-terracotta/90 transition-colors"
            >
              Enviar mensaje
            </button>
            <p className="text-xs text-warm-gray text-center">
              Tambien puedes escribirnos directamente a{" "}
              <a href="mailto:hola@kokoacademy.xyz" className="text-terracotta hover:underline">
                hola@kokoacademy.xyz
              </a>
            </p>
          </form>
        </div>
      </div>
    </main>
    <LandingFooter />
  </div>
);

export default Contact;
