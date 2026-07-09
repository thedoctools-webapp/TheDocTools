/**
 * Wave S5 | Registry-aware breadcrumbs.
 *
 * Wraps the pre-existing AutoBreadcrumbs with knowledge of registry URLs
 * (`/tools/:cat/:tool`, `/category/:cat/:sub`, `/workflows/:slug`) so labels
 * are correct even for URLs the flat toolCategories map doesn't cover.
 *
 * Emits BreadcrumbList JSON-LD unless the caller opts out. Prefer this over
 * hand-authored breadcrumbs so the link graph stays consistent.
 */
import { useLocation } from "react-router-dom";
import { CATEGORIES, TOOL_MAP, WORKFLOWS } from "@/seo/registry";
import { AutoBreadcrumbs } from "@/components/navigation/AutoBreadcrumbs";

interface Crumb { label: string; href: string; }

function resolve(pathname: string): Crumb[] | null {
  const segs = pathname.split("/").filter(Boolean);
  if (!segs.length) return null;

  // /tools/{cat}/{tool}
  if (segs[0] === "tools" && segs.length === 3) {
    const cat = CATEGORIES.find((c) => c.slug === segs[1]);
    if (!cat) return null;
    const tool = Object.values(TOOL_MAP).find((t) => t.slug === segs[2] && t.categoryId === cat.id);
    return [
      { label: "All tools", href: "/tools" },
      { label: cat.name, href: `/category/${cat.slug}` },
      { label: tool?.name ?? segs[2], href: pathname },
    ];
  }
  // /category/{cat}[/{sub}]
  if (segs[0] === "category") {
    const cat = CATEGORIES.find((c) => c.slug === segs[1]);
    if (!cat) return null;
    const crumbs: Crumb[] = [{ label: cat.name, href: `/category/${cat.slug}` }];
    if (segs[2]) {
      const sub = cat.subcategories.find((s) => s.slug === segs[2]);
      crumbs.push({ label: sub?.name ?? segs[2], href: pathname });
    }
    return crumbs;
  }
  // /workflows[/{slug}]
  if (segs[0] === "workflows") {
    const crumbs: Crumb[] = [{ label: "Workflows", href: "/workflows" }];
    if (segs[1]) {
      const w = WORKFLOWS.find((x) => x.slug === segs[1]);
      crumbs.push({ label: w?.name ?? segs[1], href: pathname });
    }
    return crumbs;
  }
  return null;
}

export default function RegistryBreadcrumbs({ className, jsonLd = true }: { className?: string; jsonLd?: boolean }) {
  const { pathname } = useLocation();
  const overrides = resolve(pathname) ?? undefined;
  return <AutoBreadcrumbs className={className} overrides={overrides} jsonLd={jsonLd} />;
}
