import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import PopularToolsRow from "@/components/PopularToolsRow";
import CategoryCardsGrid from "@/components/CategoryCardsGrid";
import FeaturedCategorySections from "@/components/FeaturedCategorySections";
import TrustSection from "@/components/TrustSection";
import RecentFavorites from "@/components/RecentFavorites";
import ToolGrid from "@/components/ToolGrid";
import Footer from "@/components/Footer";
import CommandPalette from "@/components/CommandPalette";

const Index = () => {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <CommandPalette />
      <main className="flex-1">
        <HeroSection />
        <PopularToolsRow />
        <CategoryCardsGrid />
        <FeaturedCategorySections />
        <TrustSection />
        <RecentFavorites />
        <ToolGrid />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
