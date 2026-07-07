import { useEffect } from "react";
import { ArrowLeft, Home, ChevronRight, LucideIcon } from "lucide-react";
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

const cssVarFromClass = (colorClass: string) =>
  `--${colorClass.replace("bg-", "")}`;

const ToolPageLayout = ({ title, description, icon: Icon, colorClass, children }: ToolPageLayoutProps) => {
  const { pathname } = useLocation();
  const seo = getPageSEO(pathname);
  const cssVar = cssVarFromClass(colorClass);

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
    url: `https://doctools.lovable.app${pathname}`,
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={seo.title} description={seo.description} canonical={`https://doctools.lovable.app${pathname}`} jsonLd={jsonLd} />
      <Header />
      <main id="main" className="flex-1">
        <div className="container max-w-3xl py-10">
          {/* Breadcrumb */}
          <nav className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Link to="/" className="flex items-center gap-1 hover:text-foreground transition-colors">
              <Home className="h-3 w-3" /> Home
            </Link>
            <ChevronRight className="h-3 w-3" />
            <span className="text-foreground font-medium">{title}</span>
          </nav>

          {/* Back link */}
          <Link
            to="/"
            className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to all tools
          </Link>

          {/* Tool header */}
          <div className="mb-8 flex items-center gap-4">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl"
              style={{ background: `hsl(var(${cssVar}) / 0.12)` }}
            >
              <Icon className="h-7 w-7" strokeWidth={1.8} style={{ color: `hsl(var(${cssVar}))` }} />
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