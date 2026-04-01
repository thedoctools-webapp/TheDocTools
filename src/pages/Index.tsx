import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import CategoryCardsGrid from "@/components/CategoryCardsGrid";
import PopularToolsRow from "@/components/PopularToolsRow";
import UseCaseSection from "@/components/UseCaseSection";
import StatsBar from "@/components/StatsBar";
import ToolGrid from "@/components/ToolGrid";
import TestimonialsSection from "@/components/TestimonialsSection";
import TrustSection from "@/components/TrustSection";
import Footer from "@/components/Footer";

const Index = () => {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <HeroSection />
        <CategoryCardsGrid />
        <PopularToolsRow />
        <UseCaseSection />
        <ToolGrid />
        <StatsBar />
        <TestimonialsSection />
        <TrustSection />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
