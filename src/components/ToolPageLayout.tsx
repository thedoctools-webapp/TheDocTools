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
import { toolHead } from "@/seo/toolHead";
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
  /** Hides supplemental copy on focused converter pages. */
  compactPage?: boolean;
}

const cssVarFromClass = (colorClass: string) =>
  `--${colorClass.replace("bg-", "")}`;

const ToolPageLayout = ({ title, description, icon: Icon, colorClass, children, toolId, compactPage = false }: ToolPageLayoutProps) => {
  const isMobile = useIsMobile();
  const { pathname } = useLocation();
  const content = getToolContent(pathname, title, description);
  // Title, description and structured data come from the same builder the
  // build-time copy of this page uses, so both always agree.
  const head = toolHead(pathname, title, description, content?.faqs ?? []);
  const cssVar = cssVarFromClass(colorClass);
  const registryTool = toolId ? TOOL_MAP[toolId] : undefined;

  useEffect(() => {
    trackToolUsage(title);
  }, [title]);

  // R8 | funnel tracking (auto-instruments every tool page)
  useTrackToolOpen(title, colorClass);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={head.title} description={head.description} canonical={head.canonical} jsonLd={head.jsonLd} />
      <Header />
      <main id="main" className="flex-1">
        <div className="container min-w-0 max-w-5xl py-6 sm:py-10">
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
              <Icon aria-hidden="true" className="h-7 w-7" strokeWidth={1.8} style={{ color: `hsl(var(${cssVar}))` }} />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">{title}</h1>
              <p className="mt-1 text-muted-foreground">{description}</p>
              <p className="mt-2 text-xs uppercase tracking-wider text-muted-foreground">
                {content?.outside ? "Runs in your browser | no signup" : "Runs in your browser | no upload, no signup"}
              </p>
            </div>
          </div>

          {/* Work area: the dominant element on every tool page */}
          <div data-clarity-mask="true" className="steel-bay tool-page-workbay min-w-0 overflow-x-clip p-4 sm:p-8">
            <ToolModeSwitch />
            {children}
          </div>

          {!compactPage && content && (
            <details key={isMobile ? "m" : "d"} className="steel-bay steel-bay-inset group mt-8 p-5 sm:p-6" open={!isMobile}>
              <summary className="flex min-h-[44px] cursor-pointer list-none items-center font-display text-sm font-bold uppercase tracking-wide text-foreground">
                Guide, tips and FAQ
              </summary>
              <ToolPageSections content={content} />
            </details>
          )}
          {!compactPage && registryTool && <ToolPageContent tool={registryTool} />}

          <ToolAnnouncer />
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ToolPageLayout;