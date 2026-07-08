import { useState, useEffect, lazy, Suspense } from "react";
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
import HealthCheckStrip from "@/components/HealthCheckStrip";
import { prefetchPopularTools } from "@/lib/prefetch";
const CommandPalette = lazy(() => import("@/components/CommandPalette"));

const Index = () => {
  const [params] = useSearchParams();
  const categoryParam = params.get("category") ?? "all";
  const [activeFilter, setActiveFilter] = useState(categoryParam);
  const [paletteReady, setPaletteReady] = useState(false);

  useEffect(() => {
    const arm = () => setPaletteReady(true);
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") arm();
    };
    window.addEventListener("keydown", onKey);
    const ric = (window as any).requestIdleCallback
      ? (window as any).requestIdleCallback(arm, { timeout: 2500 })
      : window.setTimeout(arm, 2000);
    return () => {
      window.removeEventListener("keydown", onKey);
      if ((window as any).cancelIdleCallback) (window as any).cancelIdleCallback(ric);
      else clearTimeout(ric);
    };
  }, []);

  useEffect(() => {
    setActiveFilter(categoryParam);
  }, [categoryParam]);

  useEffect(() => {
    prefetchPopularTools();
  }, []);

  useEffect(() => {
    if (params.has("category")) {
      const id = window.setTimeout(() => {
        document.getElementById("tools")?.scrollIntoView({ behavior: "smooth" });
      }, 120);
      return () => window.clearTimeout(id);
    }
    // Only runs once on mount to honor an initial ?category= deep link; subsequent param changes are handled by the other effect above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollToTools = () => {
    document.getElementById("tools")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      {paletteReady && (
        <Suspense fallback={null}>
          <CommandPalette />
        </Suspense>
      )}
      <main id="main" className="flex-1">
        <HeroSection />
        <HealthCheckStrip />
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
