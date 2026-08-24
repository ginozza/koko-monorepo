import { Helmet } from "react-helmet-async";
import LandingHeader from "@/components/landing/LandingHeader";
import HeroSection from "@/components/landing/HeroSection";
import PathsSection from "@/components/landing/PathsSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import KokoLabSection from "@/components/landing/KokoLabSection";
import CommunitySection from "@/components/landing/CommunitySection";
import FAQSection from "@/components/landing/FAQSection";
import PricingSection from "@/components/landing/PricingSection";
import LandingFooter from "@/components/landing/LandingFooter";
import { StickyStack } from "@/components/ui/StickyStack";

const Index = () => {
  return (
    <>
      <Helmet>
        <title>koko - Aprende compiladores, IA y sistemas operativos</title>
        <meta name="description" content="Plataforma académica universitaria. Teoría, práctica y ejecución real de código en compiladores, inteligencia artificial y sistemas operativos." />
        <link rel="canonical" href="https://kokoacademy.xyz" />
      </Helmet>
      <div className="min-h-screen bg-background text-foreground force-light">
        <LandingHeader />
        <main>
          <HeroSection />
          
          {/* GSAP Sticky Stack para el funnel de convencimiento */}
          <StickyStack 
            cards={[
              <PathsSection key="paths" />,
              <HowItWorksSection key="how" />,
            ]} 
          />

          <KokoLabSection />
          <CommunitySection />
          <PricingSection />
          <FAQSection />
        </main>
        <LandingFooter />
      </div>
    </>
  );
};

export default Index;
