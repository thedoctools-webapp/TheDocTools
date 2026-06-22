import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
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
  const [params] = useSearchParams();
  const categoryParam = params.get("category") ?? "all";
  const [activeFilter, setActiveFilter] = useState(categoryParam);

  useEffect(() => {
    setActiveFilter(categoryParam);
  }, [categoryParam]);

  useEffect(() => {
    if (params.has("category")) {
      const id = window.setTimeout(() => {
        document.getElementById("tools")?.scrollIntoView({ behavior: "smooth" });
      }, 120);
      return () => window.clearTimeout(id);
    }
  }, []);

  const scrollToTools = () => {
    document.getElementById("tools")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <CommandPalette />
      <main className="flex-1">
        <HeroSection />
        <StatsStrip />
        <PopularToolsRow />
        <CategoryCardsGrid
          onFilterChange={(filter) => {
            setActiveFilter(filter);
            scrollToTools();
          }}
        />
        <FeaturedCategorySections />
        <HowItWorks />
        <WhyDocTools />
        <UseCasesTabs />
        <RecentFavorites />
        <ToolGrid
          initialFilter={activeFilter}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
        />
        <LandingFAQ />
        <CtaBanner />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
