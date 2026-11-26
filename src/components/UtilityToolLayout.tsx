import { ArrowLeft, LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { cn } from "@/lib/utils";
import Header from "./Header";
import Footer from "./Footer";
import SEOHead from "./SEOHead";
import { getToolPageSEO, SITE_ORIGIN } from "@/lib/seoConfig";

interface UtilityToolLayoutProps {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  children: React.ReactNode;
}

const UtilityToolLayout = ({ title, description, icon: Icon, colorClass, children }: UtilityToolLayoutProps) => {
  const { pathname } = useLocation();
  const seo = getToolPageSEO(pathname, title, description);
  const url = `${SITE_ORIGIN}${pathname}`;
  const seoTitle = seo.title || `${title} | DocTools`;
  const seoDescription = seo.description || description;

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication",
        name: title,
        description: seoDescription,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any",
        url,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        publisher: { "@type": "Organization", name: "DocTools", url: SITE_ORIGIN },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "All Tools", item: `${SITE_ORIGIN}/tools` },
          { "@type": "ListItem", position: 3, name: title, item: url },
        ],
      },
    ],
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={seoTitle} description={seoDescription} canonical={url} jsonLd={jsonLd} />
      <Header />
      <main className="flex-1">
        <div className="container max-w-4xl py-10">
          <Link
            to="/"
            className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to all tools
          </Link>
          <div className="mb-8 flex items-center gap-4">
            <div className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-xl", colorClass)}>
              <Icon className="h-7 w-7 text-primary-foreground" strokeWidth={1.8} aria-hidden="true" />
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

export default UtilityToolLayout;
