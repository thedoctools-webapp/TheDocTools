import { SITE_ORIGIN } from "./urls";

export interface MetadataOverride {
  path: string; title: string | null; description: string | null;
  canonical_url: string | null; robots: string; og_image: string | null;
  is_active: boolean;
}
export function validateMetadataOverride(row: MetadataOverride): string[] {
  const errors: string[] = [];
  if (!/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$/.test(row.path) || (row.path !== "/" && row.path.endsWith("/"))) errors.push("Use a lowercase public path without query parameters or a trailing slash.");
  if (row.title != null && !row.title.trim()) errors.push("Clear the title to use the page default, or enter a title.");
  if (row.description != null && !row.description.trim()) errors.push("Clear the description to use the page default, or enter a description.");
  if (row.canonical_url && row.canonical_url !== `${SITE_ORIGIN}${row.path}`) errors.push("The canonical must be this page's own published address.");
  const robots = row.robots.toLowerCase().split(",").map((v) => v.trim());
  if (robots.length !== 2 || !robots.some((v) => v === "index" || v === "noindex") || !robots.some((v) => v === "follow" || v === "nofollow")) errors.push("Choose index or noindex together with follow or nofollow.");
  if (row.og_image) {
    try { if (new URL(row.og_image).protocol !== "https:") throw new Error(); }
    catch { errors.push("The social image needs a full HTTPS address."); }
  }
  return errors;
}
export function applyMetadataOverride<T extends { title: string; description: string; canonical: string; ogImage?: string }>(base: T, row?: MetadataOverride): T {
  if (!row?.is_active || validateMetadataOverride(row).length) return base;
  return { ...base, title: row.title || base.title, description: row.description || base.description,
    canonical: row.canonical_url || base.canonical, ogImage: row.og_image || base.ogImage };
}