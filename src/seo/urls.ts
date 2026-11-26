/**
 * Wave S2 | Canonical URL grammar.
 *
 * Single source of truth for every SEO-relevant URL DocTools ships. Every
 * generator (sitemap, JSON-LD, breadcrumbs, RelatedTools) MUST import from
 * here; never assemble URL strings inline. Rules:
 *   - lowercase, no trailing slash, no query string in canonical
 *   - depth budget: max 3 segments after origin
 *   - immutable slugs; renames go through `LEGACY_REDIRECTS`
 */
import type { Category, Subcategory } from "./registry/categories";
import type { Tool } from "./registry/tools";
import type { Workflow } from "./registry/workflows";

export const SITE_ORIGIN = "https://thedoctools.lovable.app";

const clean = (s: string) => s.toLowerCase().replace(/\/+$/g, "");

export const url = {
  home: () => "/",
  allTools: () => "/tools",
  category: (c: Pick<Category, "slug">) => clean(`/category/${c.slug}`),
  subcategory: (c: Pick<Category, "slug">, s: Pick<Subcategory, "slug">) =>
    clean(`/category/${c.slug}/${s.slug}`),
  /** Canonical tool URL currently served by the app; nested paths remain aliases. */
  tool: (_c: Pick<Category, "slug">, t: Pick<Tool, "slug">) => clean(`/${t.slug}`),
  /** Explicit flat tool URL for call sites that do not have a category. */
  toolFlat: (t: Pick<Tool, "slug">) => clean(`/${t.slug}`),
  converter: (slug: string) => clean(`/convert/${slug}`),
  workflows: () => "/workflows",
  workflow: (w: Pick<Workflow, "slug">) => clean(`/workflows/${w.slug}`),
  absolute: (path: string) => `${SITE_ORIGIN}${path}`,
};

/** Enforce canonical form for a given path. Used by canonical-normalizer middleware. */
export function canonicalize(path: string): string {
  if (!path.startsWith("/")) return path;
  const [pathname, hash] = path.split("#");
  const trimmed = clean(pathname.toLowerCase()) || "/";
  return hash ? `${trimmed}#${hash}` : trimmed;
}
