import HeroSection from "@/components/marketing/HeroSection";
import ProductPreview from "@/components/marketing/ProductPreview";
import FeaturesSection from "@/components/marketing/FeaturesSection";
import HowItWorksSection from "@/components/marketing/HowItWorksSection";
import WhyDevFlowSection from "@/components/marketing/WhyDevFlowSection";
import FinalCta from "@/components/marketing/FinalCta";
import HomeFooter from "@/components/marketing/HomeFooter";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <main>
        <HeroSection />

        <ProductPreview />

        <FeaturesSection />

        <HowItWorksSection />

        <WhyDevFlowSection />

        <FinalCta />
      </main>

      <HomeFooter />
    </div>
  );
}