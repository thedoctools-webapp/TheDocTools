import { SITE_ORIGIN } from "./urls";
import type { MetadataOverride } from "./metadataValidation";

export interface PublishedArticle {
  slug: string; title: string; excerpt: string | null; body_mdx: string | null;
  published_at: string | null; updated_at: string; reading_time_min: number | null;
  seo_title: string | null; seo_description: string | null;
  og_image?: string | null; cover_image?: string | null;
  author?: { name: string; type?: "Person" | "Organization" } | null; category?: { name: string } | null;
}
export interface PublishedDoc extends PublishedArticle {
  section: { slug: string; name: string };
}
export interface PublishedContent { articles: PublishedArticle[]; docs: PublishedDoc[]; overrides?: MetadataOverride[] }
export const emptyPublishedContent = (): PublishedContent => ({ articles: [], docs: [] });
export const isPublicSlug = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
export const articlePath = (p: PublishedArticle) => `/blog/${p.slug}`;
export const docPath = (p: PublishedDoc) => `/docs/${p.section.slug}/${p.slug}`;
const imageUrl = (value?: string | null) => {
  if (!value) return undefined;
  try { const u = new URL(value, SITE_ORIGIN); return u.protocol === "https:" ? u.href : undefined; }
  catch { return undefined; }
};
export function contentHead(p: PublishedArticle, path = articlePath(p), article = true) {
  const canonical = `${SITE_ORIGIN}${path}`;
  const description = p.seo_description?.trim() || p.excerpt?.trim() || `Read ${p.title} on DocTools.`;
  const image = imageUrl(p.og_image || p.cover_image);
  return {
    title: p.seo_title?.trim() || p.title, description, canonical, h1: p.title, ogImage: image,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        { "@type": article ? "Article" : "WebPage", headline: p.title, name: p.title,
          description, url: canonical, mainEntityOfPage: canonical,
          ...(p.published_at ? { datePublished: p.published_at } : {}),
          ...(p.updated_at ? { dateModified: p.updated_at } : {}),
          ...(image ? { image } : {}),
          ...(p.author?.name ? { author: { ...(p.author.type ? { "@type": p.author.type } : {}), name: p.author.name } } : {}),
          publisher: { "@type": "Organization", name: "DocTools", url: SITE_ORIGIN } },
        { "@type": "BreadcrumbList", itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: article ? "Blog" : "Documentation", item: `${SITE_ORIGIN}/${article ? "blog" : "docs"}` },
          { "@type": "ListItem", position: 3, name: p.title, item: canonical },
        ] },
      ],
    },
  };
}

/** Only explicit, currently published rows can enter a public build snapshot. */
export function eligiblePublishedRows<T extends { slug: string; title: string; status: string; deleted_at: string | null; published_at?: string | null }>(rows: T[], now = Date.now()): T[] {
  return rows.filter((p) => p.status === "published" && p.deleted_at == null &&
    (!p.published_at || (Number.isFinite(Date.parse(p.published_at)) && Date.parse(p.published_at) <= now)))
    .map((p) => {
      if (!isPublicSlug(p.slug) || !p.title?.trim()) throw new Error("Invalid published content slug or title; SEO build stopped.");
      return p;
    });
}