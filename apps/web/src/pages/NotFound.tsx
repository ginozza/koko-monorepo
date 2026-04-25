import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";

const NotFound = () => {
  return (
    <div className="min-h-screen flex flex-col bg-parchment">
      <LandingHeader />
      <main className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <h1 className="mb-4 text-5xl font-bold text-terracotta">404</h1>
          <p className="mb-4 text-xl text-warm-gray">¡Oops! Página no encontrada</p>
          <a href="/" className="text-primary underline hover:text-primary/90">
            Volver al inicio
          </a>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
};

export default NotFound;
