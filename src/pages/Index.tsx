import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import StatsStrip from "@/components/landing/StatsStrip";
import PopularToolsRow from "@/components/PopularToolsRow";
import CategoryCardsGrid from "@/components/CategoryCardsGrid";
import FeaturedCategorySections from "@/components/FeaturedCategorySections";
import HowItWorks from "@/components/landing/HowItWorks";
import WhyDocTools from "@/components/landing/WhyDocTools";
import UseCasesTabs from "@/components/landing/UseCasesTabs";
import RecentFavorites from "@/components/RecentFavorites";
import ToolGrid from "@/components/ToolGrid";
import LandingFAQ from "@/components/landing/LandingFAQ";
import CtaBanner from "@/components/landing/CtaBanner";
import Footer from "@/components/Footer";
import CommandPalette from "@/components/CommandPalette";

const Index = () => {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <CommandPalette />
      <main className="flex-1">
        <HeroSection />
        <StatsStrip />
        <PopularToolsRow />
        <CategoryCardsGrid />
        <FeaturedCategorySections />
        <HowItWorks />
        <WhyDocTools />
        <UseCasesTabs />
        <RecentFavorites />
        <ToolGrid />
        <LandingFAQ />
        <CtaBanner />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
