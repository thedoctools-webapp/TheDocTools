// Wave E - Route-derived breadcrumbs. Reads the current pathname and maps
// segments to human labels using the tool registry, then falls back to
// title-cased segment names. Emits BreadcrumbList JSON-LD so search
// engines index the trail without every page duplicating the schema.
import { Fragment, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { ChevronRight, Home } from "lucide-react";
import { cn } from "@/lib/utils";
import { allTools, categories } from "@/lib/toolCategories";
import { SITE_ORIGIN } from "@/lib/seoConfig";

interface Crumb {
  label: string;
  href: string;
}

const STATIC_LABELS: Record<string, string> = {
  tools: "All Tools",
  pricing: "Pricing",
  docs: "Docs",
  dashboard: "Dashboard",
  admin: "Admin",
  developers: "Developers",
  status: "Status",
  changelog: "Changelog",
  roadmap: "Roadmap",
  trust: "Trust",
  workspace: "Canvas",
  history: "History",
  search: "Search",
  profile: "Profile",
  login: "Sign in",
  register: "Sign up",
  pdf: "PDF",
  image: "Image",
  text: "Text",
  data: "Data",
  dev: "Developer",
};

function titleCase(seg: string) {
  return seg
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function labelFor(seg: string, href: string): string {
  if (STATIC_LABELS[seg]) return STATIC_LABELS[seg];
  const tool = allTools.find((t) => t.href === href);
  if (tool) return tool.title;
  return titleCase(seg);
}

function categoryForTool(href: string): { label: string; href: string } | null {
  for (const cat of categories) {
    if (cat.tools.some((t) => t.href === href)) {
      return { label: cat.label, href: "/tools" };
    }
  }
  return null;
}

export function useBreadcrumbs(overrides?: Crumb[]): Crumb[] {
  const { pathname } = useLocation();
  return useMemo(() => {
    if (overrides?.length) return overrides;
    if (pathname === "/") return [];
    const segments = pathname.split("/").filter(Boolean);
    const crumbs: Crumb[] = [];
    let acc = "";
    for (const seg of segments) {
      acc += `/${seg}`;
      crumbs.push({ label: labelFor(seg, acc), href: acc });
    }
    // For tool pages, insert a category crumb before the tool name.
    const last = crumbs[crumbs.length - 1];
    if (last && crumbs.length === 1) {
      const cat = categoryForTool(last.href);
      if (cat) crumbs.unshift(cat);
    }
    return crumbs;
  }, [pathname, overrides]);
}

interface AutoBreadcrumbsProps {
  className?: string;
  overrides?: Crumb[];
  /** Emit JSON-LD schema block for search engines. */
  jsonLd?: boolean;
}

export function AutoBreadcrumbs({ className, overrides, jsonLd = false }: AutoBreadcrumbsProps) {
  const crumbs = useBreadcrumbs(overrides);
  if (crumbs.length === 0) return null;

  const schema = jsonLd
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
          ...crumbs.map((c, i) => ({
            "@type": "ListItem",
            position: i + 2,
            name: c.label,
            item: `${SITE_ORIGIN}${c.href}`,
          })),
        ],
      }
    : null;

  return (
    <>
      <nav
        aria-label="Breadcrumb"
        className={cn("flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground", className)}
      >
        <Link
          to="/"
          className="flex min-h-6 min-w-6 items-center gap-1 rounded-sm px-1 py-0.5 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Home className="h-3 w-3" aria-hidden="true" /> <span className="sr-only sm:not-sr-only">Home</span>
        </Link>
        {crumbs.map((c, i) => {
          const last = i === crumbs.length - 1;
          return (
            <Fragment key={c.href}>
              <ChevronRight className="h-3 w-3 shrink-0 opacity-60" aria-hidden="true" />
              {last ? (
                <span aria-current="page" className="font-medium text-foreground">
                  {c.label}
                </span>
              ) : (
                <Link
                  to={c.href}
                  className="inline-flex min-h-6 items-center rounded-sm px-1 py-0.5 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {c.label}
                </Link>
              )}
            </Fragment>
          );
        })}
      </nav>
      {schema ? (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      ) : null}
    </>
  );
}

export default AutoBreadcrumbs;
