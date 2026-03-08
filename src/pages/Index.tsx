import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import ToolGrid from "@/components/ToolGrid";
import Footer from "@/components/Footer";

const Index = () => {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="flex-1">
        <HeroSection />
        <ToolGrid />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
