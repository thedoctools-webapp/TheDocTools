import { useSearchParams } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ToolGrid from "@/components/ToolGrid";
import SEOHead from "@/components/SEOHead";

const AllTools = () => {
  const [params] = useSearchParams();
  const category = params.get("category") ?? "all";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SEOHead
        title="All Tools | DocTools"
        description="Browse all 380+ free DocTools utilities for PDF, images, documents, developers and more."
      />
      <Header />
      <main className="flex-1 pt-12 pb-20">
        <div className="container max-w-7xl">
          <div className="mb-8 text-center">
            <h1 className="font-display text-3xl font-bold text-foreground sm:text-4xl">
              All Tools
            </h1>
            <p className="mt-3 text-muted-foreground">
              Every DocTools utility | free, fast, and processed in your browser.
            </p>
          </div>
          <ToolGrid initialFilter={category} />
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default AllTools;
