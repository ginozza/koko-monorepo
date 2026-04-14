import LandingHeader from "@/components/landing/LandingHeader";
import HeroSection from "@/components/landing/HeroSection";
import TrustedBySection from "@/components/landing/TrustedBySection";
import PathsSection from "@/components/landing/PathsSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import PlatformPreviewSection from "@/components/landing/PlatformPreviewSection";
import CommunitySection from "@/components/landing/CommunitySection";
import WhyDifferentSection from "@/components/landing/WhyDifferentSection";
import PricingSection from "@/components/landing/PricingSection";
import LandingFooter from "@/components/landing/LandingFooter";

const Index = () => {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <LandingHeader />
      <main>
        <HeroSection />
        <TrustedBySection />
        <PathsSection />
        <HowItWorksSection />
        <PlatformPreviewSection />
        <CommunitySection />
        <WhyDifferentSection />
        <PricingSection />
      </main>
      <LandingFooter />
    </div>
  );
};

export default Index;
