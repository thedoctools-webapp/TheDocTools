/**
 * Old-style tool addresses (`/tools/{slug}` and `/tools/{category}/{slug}`).
 * The tool itself lives at the flat `/{slug}` address. The router forwards
 * these in the browser; the build writes a small forwarding page for each so
 * a reader that does not run scripts is sent to the tool as well, instead of
 * seeing the general fallback page.
 */
import { allTools, categories } from "../lib/toolCategories";
import { CATEGORIES } from "./registry/categories";
import { TOOLS } from "./registry/tools";
import { slugifyCategory } from "./pageHead";

export interface OldToolAddress {
  from: string;
  to: string;
  /** Name of the tool the address forwards to. */
  label: string;
}

const FLAT = /^\/[a-z0-9-]+$/;
const liveTools = new Map(allTools.filter((t) => FLAT.test(t.href)).map((t) => [t.href, t.title]));

/** The flat address of a live tool with this slug, if there is one. */
export function flatToolAddress(slug: string): string | undefined {
  const path = `/${slug.toLowerCase()}`;
  return liveTools.has(path) ? path : undefined;
}

export function oldToolAddresses(): OldToolAddress[] {
  const hubs = new Set(categories.map((c) => `/tools/${slugifyCategory(c.label)}`));
  const seen = new Set<string>();
  const out: OldToolAddress[] = [];
  const add = (from: string, to: string) => {
    const label = liveTools.get(to);
    if (!label || seen.has(from) || hubs.has(from)) return;
    seen.add(from);
    out.push({ from, to, label });
  };

  for (const c of categories) {
    const hub = `/tools/${slugifyCategory(c.label)}`;
    for (const t of c.tools) {
      add(`/tools${t.href}`, t.href);
      add(`${hub}${t.href}`, t.href);
    }
  }
  for (const t of TOOLS) {
    const cat = CATEGORIES.find((c) => c.id === t.categoryId);
    if (cat) add(`/tools/${cat.slug}/${t.slug}`, `/${t.slug}`);
  }
  return out;
}
