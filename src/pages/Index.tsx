import { useState, useEffect, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import LiveActivityTicker from "@/components/LiveActivityTicker";
import StatsStrip from "@/components/landing/StatsStrip";
import PopularToolsRow from "@/components/PopularToolsRow";
import CategoryCardsGrid from "@/components/CategoryCardsGrid";
import FeaturedCategorySections from "@/components/FeaturedCategorySections";
import HowItWorks from "@/components/landing/HowItWorks";
import WhyDocTools from "@/components/landing/WhyDocTools";
import CanvasTeaser from "@/components/landing/CanvasTeaser";
import UseCasesTabs from "@/components/landing/UseCasesTabs";
import RecentFavorites from "@/components/RecentFavorites";
import ToolGrid from "@/components/ToolGrid";
import LandingFAQ, { landingFaqs } from "@/components/landing/LandingFAQ";
import CtaBanner from "@/components/landing/CtaBanner";
import Footer from "@/components/Footer";
import HealthCheckStrip from "@/components/HealthCheckStrip";
import ExitIntentEmailModal from "@/components/conversion/ExitIntentEmailModal";
import SEOHead from "@/components/SEOHead";
import { getPageSEO, SITE_ORIGIN } from "@/lib/seoConfig";
import { prefetchPopularTools } from "@/lib/prefetch";

const Index = () => {
  const [params] = useSearchParams();
  const categoryParam = params.get("category") ?? "all";
  const [activeFilter, setActiveFilter] = useState(categoryParam);

  // Palette now mounted globally in App.tsx (R11) | no per-page arming here.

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

  const seo = getPageSEO("/");
  const jsonLd = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "SoftwareApplication",
          name: "DocTools",
          applicationCategory: "ProductivityApplication",
          operatingSystem: "Web",
          url: `${SITE_ORIGIN}/`,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          aggregateRating: { "@type": "AggregateRating", ratingValue: "4.8", ratingCount: "1240" },
        },
        {
          "@type": "FAQPage",
          mainEntity: landingFaqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        },
      ],
    }),
    []
  );

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={seo.title} description={seo.description} canonical={`${SITE_ORIGIN}/`} jsonLd={jsonLd} />
      <Header />
      <main id="main" className="flex-1">
        <HeroSection />
        <LiveActivityTicker />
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
        <CanvasTeaser />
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
      <ExitIntentEmailModal />
    </div>
  );
};

export default Index;
