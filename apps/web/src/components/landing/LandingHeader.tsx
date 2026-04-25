import { Button } from "@/components/ui/button";
import { Ghost } from "lucide-react";
import { Link } from "react-router-dom";

const LandingHeader = () => {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-border bg-parchment/80 backdrop-blur-md">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-8">
        <Link to="/" aria-label="Ir al inicio" className="flex items-center gap-2 transition-opacity hover:opacity-80">
          <Ghost className="h-6 w-6 text-terracotta" />
          <span className="text-xl font-serif font-semibold tracking-tight text-foreground">
            koko
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <Button asChild variant="outline" size="sm" className="border-cream-border bg-ivory text-foreground hover:bg-[#f0eee4] hover:text-terracotta transition-all hover:-translate-y-0.5 active:translate-y-0 ring-shadow">
            <Link to="/login">Iniciar sesión</Link>
          </Button>
          <Button asChild size="sm" className="bg-terracotta text-white hover:bg-terracotta-hover shadow-md transition-shadow">
            <Link to="/register">Crear cuenta</Link>
          </Button>
        </div>
      </div>
    </header>
  );
};

export default LandingHeader;
