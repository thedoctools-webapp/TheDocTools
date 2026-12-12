import { useIsMobile } from "@/hooks/use-mobile";
import { useEffect } from "react";
import { ArrowLeft, LucideIcon } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import Header from "./Header";
import Footer from "./Footer";
import SEOHead from "./SEOHead";
import ToolAnnouncer from "./ToolAnnouncer";
import AutoBreadcrumbs from "./navigation/AutoBreadcrumbs";
import ToolPageContent from "./tool/ToolPageContent";
import ToolPageSections from "./tool/ToolPageSections";
import ToolModeSwitch from "./tool/ToolModeSwitch";
import { getToolPageSEO, SITE_ORIGIN } from "@/lib/seoConfig";
import { trackToolUsage } from "@/lib/trackToolUsage";
import { useTrackToolOpen } from "@/hooks/useTrackFunnel";
import { TOOL_MAP } from "@/seo/registry";
import { getToolContent } from "@/seo/toolContent";


interface ToolPageLayoutProps {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  children: React.ReactNode;
  /** Phase 4 | Registry tool id; renders the canonical content block when present. */
  toolId?: string;
}

const cssVarFromClass = (colorClass: string) =>
  `--${colorClass.replace("bg-", "")}`;

const ToolPageLayout = ({ title, description, icon: Icon, colorClass, children, toolId }: ToolPageLayoutProps) => {
  const isMobile = useIsMobile();
  const { pathname } = useLocation();
  const content = getToolContent(pathname, title, description);
  const seo = getToolPageSEO(pathname, title, description);
  const cssVar = cssVarFromClass(colorClass);
  const url = `${SITE_ORIGIN}${pathname}`;
  const registryTool = toolId ? TOOL_MAP[toolId] : undefined;

  useEffect(() => {
    trackToolUsage(title);
  }, [title]);

  // R8 | funnel tracking (auto-instruments every tool page)
  useTrackToolOpen(title, colorClass);

  // Combined @graph: WebApplication + BreadcrumbList (+ FAQPage mirroring the
  // visible accordion word for word) so one JSON-LD block feeds every
  // rich-result and AI-answer surface for the page.
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["SoftwareApplication", "WebApplication"],
        name: title,
        description: seo.description,
        applicationCategory: "UtilitiesApplication",
        browserRequirements: "Requires JavaScript. Runs in any modern browser.",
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
      ...(content && content.faqs.length > 0
        ? [
            {
              "@type": "FAQPage",
              mainEntity: content.faqs.map((f) => ({
                "@type": "Question",
                name: f.q,
                acceptedAnswer: { "@type": "Answer", text: f.a },
              })),
            },
          ]
        : []),
    ],
  };


  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={seo.title} description={seo.description} canonical={url} jsonLd={jsonLd} />
      <Header />
      <main id="main" className="flex-1">
        <div className="container min-w-0 max-w-5xl py-10">
          {/* Wave E: route-derived breadcrumbs (replaces hand-rolled trail). */}
          <AutoBreadcrumbs className="mb-6" />

          {/* Back link */}
          <Link
            to="/"
            className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" /> Back to all tools
          </Link>

          {/* Tool header */}
          <div className="mb-6 flex items-start gap-4">
            <div
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-border/60"
              style={{ background: `hsl(var(${cssVar}) / 0.12)` }}
            >
              <Icon className="h-7 w-7" strokeWidth={1.8} style={{ color: `hsl(var(${cssVar}))` }} />
            </div>
            <div>
              <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{title}</h1>
              <p className="mt-1 text-muted-foreground">{description}</p>
              <p className="mt-2 text-xs uppercase tracking-wider text-muted-foreground">
                {content?.outside ? "Runs in your browser | no signup" : "Runs in your browser | no upload, no signup"}
              </p>
            </div>
          </div>

          {/* Work area: the dominant element on every tool page */}
          <div className="steel-bay tool-page-workbay min-w-0 overflow-x-clip p-5 sm:p-8">
            <ToolModeSwitch />
            {children}
          </div>

          {content && (
            <details key={isMobile ? "m" : "d"} className="steel-bay steel-bay-inset group mt-8 p-5 sm:p-6" open={!isMobile}>
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center font-display text-sm font-bold uppercase tracking-wide text-foreground">
                Guide, tips and FAQ
              </summary>
              <ToolPageSections content={content} />
            </details>
          )}
          {registryTool && <ToolPageContent tool={registryTool} />}

          <ToolAnnouncer />
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ToolPageLayout;