import { Button } from "@/components/ui/button";

import { Link } from "react-router-dom";

const LandingHeader = () => {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-border bg-parchment/80 backdrop-blur-md">
      <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-8">
        <Link to="/" aria-label="Ir al inicio" className="flex items-center gap-2 transition-opacity hover:opacity-80">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="h-6 w-6 text-terracotta">
            <path d="M12 2a7.5 7.5 0 0 0-7.5 7.5v11.8l2.2-1.8 2.8 2.2 3-2.2 3 2.2 2.8-2.2 2.2 1.8V9.5A7.5 7.5 0 0 0 12 2z"/>
            <circle cx="9.5" cy="10.5" r="2.5" fill="currentColor"/>
            <circle cx="14.5" cy="10.5" r="2.5" fill="currentColor"/>
            <path d="M12 10.5h1"/>
            <path d="M7 10.5l-2.5-2"/>
            <path d="M17 10.5l2.5-2"/>
          </svg>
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
