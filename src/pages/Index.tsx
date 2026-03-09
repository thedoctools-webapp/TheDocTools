import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import ToolGrid from "@/components/ToolGrid";
import WorkYourWaySection from "@/components/WorkYourWaySection";
import PremiumSection from "@/components/PremiumSection";
import ILoveIMGSection from "@/components/ILoveIMGSection";
import TrustSection from "@/components/TrustSection";
import Footer from "@/components/Footer";

const Index = () => {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <HeroSection />
        <ToolGrid />
        <WorkYourWaySection />
        <PremiumSection />
        <ILoveIMGSection />
        <TrustSection />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
