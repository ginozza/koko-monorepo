import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import PricingSection from "@/components/landing/PricingSection";

const Pricing = () => {
  return (
    <div className="min-h-screen bg-parchment force-light">
      <LandingHeader />
      <main className="pt-20 pb-8">
        <div className="container mx-auto px-4 text-center mb-6">
          <h1 className="text-5xl font-serif font-bold text-foreground mb-2">Planes y Precios</h1>
          <p className="text-lg text-warm-gray max-w-2xl mx-auto">
            Elige el plan que mejor se adapte a tu ritmo de aprendizaje y profundidad técnica.
          </p>
        </div>
        <PricingSection hideHeading />
      </main>
      <LandingFooter />
    </div>
  );
};

export default Pricing;
