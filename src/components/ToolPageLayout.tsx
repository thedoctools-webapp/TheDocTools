import { useEffect } from "react";
import { ArrowLeft, LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import Header from "./Header";
import Footer from "./Footer";
import SEOHead from "./SEOHead";
import { getPageSEO } from "@/lib/seoConfig";
import { trackToolUsage } from "@/lib/trackToolUsage";

interface ToolPageLayoutProps {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  children: React.ReactNode;
}

const ToolPageLayout = ({ title, description, icon: Icon, colorClass, children }: ToolPageLayoutProps) => {
  const { pathname } = useLocation();
  const seo = getPageSEO(pathname);

  useEffect(() => {
    trackToolUsage(title);
  }, [title]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: title,
    description: seo.description,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Web",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    url: `https://ilovepdf.lovable.app${pathname}`,
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SEOHead title={seo.title} description={seo.description} canonical={`https://ilovepdf.lovable.app${pathname}`} jsonLd={jsonLd} />
      <Header />
      <main className="flex-1">
        <div className="container max-w-3xl py-10">
          <Link
            to="/"
            className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to all tools
          </Link>
          <div className="mb-8 flex items-center gap-4">
            <div className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-xl", colorClass)}>
              <Icon className="h-7 w-7 text-white" strokeWidth={1.8} />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{title}</h1>
              <p className="mt-0.5 text-muted-foreground">{description}</p>
            </div>
          </div>
          {children}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ToolPageLayout;
