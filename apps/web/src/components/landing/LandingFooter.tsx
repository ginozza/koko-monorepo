import { Github, Instagram } from "lucide-react";
import KokoLogo from "@/components/ui/KokoLogo";
import { Link } from "react-router-dom";

const footerLinks = {
  Plataforma: [
    { label: "Rutas de aprendizaje", href: "/courses" },
    { label: "Precios", href: "/pricing" },
    { label: "Comunidad", href: "/community" },
    { label: "FAQ", href: "/faq" },
  ],
  Conocenos: [
    { label: "Quienes somos", href: "/about" },
    { label: "Vision", href: "/vision" },
    { label: "Mision", href: "/mission" },
  ],
  Legal: [
    { label: "Terminos de servicio", href: "/terms" },
    { label: "Politica de privacidad", href: "/privacy" },
  ],
  Contacto: [
    {
      label: "soporte@kokoacademy.xyz",
      href: "mailto:soporte@kokoacademy.xyz",
    },
    { label: "Contacto", href: "/contact" },
  ],
};

const socials = [
  { icon: Github, href: "https://github.com/Koko-Academy", label: "GitHub" },
  {
    icon: Instagram,
    href: "https://instagram.com/kokoacademy.xyz",
    label: "Instagram",
  },
];

const LandingFooter = () => {
  return (
    <footer className="border-t border-border bg-background py-16">
      <div className="container mx-auto px-4 md:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          {/* Brand */}
          <div>
            <Link
              to="/"
              className="mb-3 flex items-center gap-2 transition-opacity hover:opacity-80"
            >
              <KokoLogo className="h-5 w-5" />
              <span className="text-xl font-serif font-bold text-foreground">
                koko
              </span>
            </Link>
          </div>

          {/* Link columns */}
          {Object.entries(footerLinks).map(([title, links]) => (
            <div key={title}>
              <h4 className="mb-3 text-sm font-semibold text-foreground">
                {title}
              </h4>
              <ul className="space-y-2">
                {links.map((link) => (
                  <li key={link.label}>
                    {link.href.startsWith("/") ? (
                      <Link
                        to={link.href}
                        className="text-sm text-muted-foreground hover:text-terracotta transition-colors"
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <a
                        href={link.href}
                        className="text-sm text-muted-foreground hover:text-terracotta transition-colors"
                      >
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Socials + copyright */}
        <div className="mt-12 flex flex-col items-center gap-4 border-t border-border pt-8 md:flex-row md:justify-between">
          <div className="flex gap-4">
            {socials.map((social) => (
              <a
                key={social.label}
                href={social.href}
                aria-label={social.label}
                className="flex h-9 w-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-terracotta/10 hover:text-terracotta"
              >
                <social.icon className="h-5 w-5" />
              </a>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} koko. Todos los derechos reservados.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default LandingFooter;
