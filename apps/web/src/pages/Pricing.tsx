import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import PricingSection from "@/components/landing/PricingSection";

const Pricing = () => {
  return (
    <div className="min-h-screen bg-parchment force-light">
      <LandingHeader />
      <main className="py-20">
        <div className="container mx-auto px-4 text-center mb-16">
          <h1 className="text-5xl font-serif font-bold text-foreground mb-4">Planes y Precios</h1>
          <p className="text-xl text-warm-gray max-w-2xl mx-auto">
            Elige el plan que mejor se adapte a tu ritmo de aprendizaje y profundidad técnica.
          </p>
        </div>
        <PricingSection />
      </main>
      <LandingFooter />
    </div>
  );
};

export default Pricing;
