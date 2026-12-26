/**
 * Sitemap contents, kept free of file access so the rules are tested in Node.
 * scripts/generate-sitemap.ts writes the result into public/.
 *
 * Shards:
 *   sitemap-marketing.xml  -> home + static information pages
 *   sitemap-categories.xml -> /category/* and the /tools/{category} hubs
 *   sitemap-tools.xml      -> tool pages (flat canonical addresses)
 *   sitemap-converters.xml -> /convert/{from-to}
 *   sitemap-workflows.xml  -> /workflows/*
 *
 * `lastmod` is written only when a page has its own recorded date
 * (`updatedAt` in the SEO registry). The build date is never used: a date
 * that changes on every build tells search engines nothing about the page.
 */
import { articlePath, docPath, emptyPublishedContent, type PublishedContent } from "./publishedContent";
import { categories as legacyCategories } from "../lib/toolCategories";
import { converterPairs } from "../lib/converterPairs";
import { toolSitemapEntries } from "../tools/registry";
import { CATEGORIES } from "./registry/categories";
import { TOOLS } from "./registry/tools";
import { WORKFLOWS } from "./registry/workflows";
import { slugifyCategory } from "./pageHead";
import { SITE_ORIGIN, url } from "./urls";
import { validateMetadataOverride } from "./metadataValidation";

export interface SitemapEntry {
  path: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

export type SitemapShard = [file: string, entries: SitemapEntry[]];

/** Only a full calendar date recorded for the page itself is passed on. */
const pageDate = (value: string | undefined) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined);

function marketingEntries(): SitemapEntry[] {
  return [
    { path: "/", changefreq: "daily", priority: "1.0" },
    { path: "/tools", changefreq: "weekly", priority: "0.9" },
    { path: "/workflows", changefreq: "weekly", priority: "0.8" },
    { path: "/docs", changefreq: "weekly", priority: "0.7" },
    { path: "/blog", changefreq: "weekly", priority: "0.7" },
    { path: "/about", changefreq: "monthly", priority: "0.6" },
    { path: "/contact", changefreq: "monthly", priority: "0.5" },
    { path: "/careers", changefreq: "monthly", priority: "0.5" },
    { path: "/changelog", changefreq: "weekly", priority: "0.6" },
    { path: "/roadmap", changefreq: "weekly", priority: "0.6" },
    { path: "/help", changefreq: "monthly", priority: "0.6" },
    { path: "/privacy", changefreq: "yearly", priority: "0.4" },
    { path: "/terms", changefreq: "yearly", priority: "0.4" },
    { path: "/licences", changefreq: "monthly", priority: "0.3" },
    { path: "/cookies", changefreq: "yearly", priority: "0.3" },
    { path: "/gdpr", changefreq: "yearly", priority: "0.3" },
    { path: "/security", changefreq: "yearly", priority: "0.4" },
    { path: "/dpa", changefreq: "yearly", priority: "0.3" },
    { path: "/trust", changefreq: "monthly", priority: "0.6" },
    { path: "/embed", changefreq: "monthly", priority: "0.5" },
    { path: "/developers/api", changefreq: "monthly", priority: "0.6" },
  ];
}

function categoryEntries(): SitemapEntry[] {
  const out: SitemapEntry[] = [];
  for (const c of CATEGORIES) {
    out.push({ path: url.category(c), changefreq: "weekly", priority: "0.8" });
    for (const s of c.subcategories) {
      out.push({ path: url.subcategory(c, s), changefreq: "weekly", priority: "0.7" });
    }
  }
  // /tools/{category} hubs
  for (const c of legacyCategories) {
    out.push({ path: `/tools/${slugifyCategory(c.label)}`, changefreq: "weekly", priority: "0.6" });
  }
  return out;
}

function toolEntries(): SitemapEntry[] {
  const seen = new Set<string>();
  const out: SitemapEntry[] = [];
  const add = (e: SitemapEntry) => {
    if (seen.has(e.path)) return;
    seen.add(e.path);
    out.push(e);
  };
  // 1) SEO registry tools: the only ones with a recorded page date.
  for (const t of TOOLS) {
    if (!t.indexable) continue;
    const cat = CATEGORIES.find((c) => c.id === t.categoryId);
    if (!cat) continue;
    add({ path: url.tool(cat, t), changefreq: "weekly", priority: "0.8", lastmod: pageDate(t.updatedAt) });
  }
  // 2) Tools built on the src/tools/<slug>/ pattern
  for (const e of toolSitemapEntries) add({ ...e });
  // 3) Remaining catalogue tools
  for (const cat of legacyCategories) {
    for (const tool of cat.tools) {
      add({ path: tool.href, changefreq: "weekly", priority: tool.isPopular ? "0.7" : "0.5" });
    }
  }
  return out;
}

const converterEntries = (): SitemapEntry[] =>
  converterPairs.map((p) => ({ path: url.converter(p.slug), changefreq: "monthly", priority: "0.7" }));

const workflowEntries = (): SitemapEntry[] =>
  WORKFLOWS.filter((w) => w.indexable).map((w) => ({
    path: url.workflow(w),
    changefreq: "monthly",
    priority: "0.7",
    lastmod: pageDate(w.updatedAt),
  }));

export function sitemapShards(content: PublishedContent = emptyPublishedContent()): SitemapShard[] {
  const excluded = new Set((content.overrides ?? []).filter((r) => r.is_active && validateMetadataOverride(r).length === 0 && /\bnoindex\b/i.test(r.robots)).map((r) => r.path));
  const shards: SitemapShard[] = [
    ["sitemap-marketing.xml", marketingEntries()],
    ["sitemap-categories.xml", categoryEntries()],
    ["sitemap-tools.xml", toolEntries()],
    ["sitemap-converters.xml", converterEntries()],
    ["sitemap-workflows.xml", workflowEntries()],
    ["sitemap-blog.xml", content.articles.map((p) => ({ path: articlePath(p), lastmod: pageDate(p.updated_at?.slice(0, 10)), changefreq: "monthly", priority: "0.6" }))],
    ["sitemap-docs.xml", content.docs.map((p) => ({ path: docPath(p), lastmod: pageDate(p.updated_at?.slice(0, 10)), changefreq: "monthly", priority: "0.6" }))],
  ];
  return shards.map(([file, entries]) => [file, entries.filter((e) => !excluded.has(e.path))]);
}

export function urlXml(e: SitemapEntry): string {
  return [
    "  <url>",
    `    <loc>${SITE_ORIGIN}${e.path}</loc>`,
    e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>` : null,
    e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
    e.priority ? `    <priority>${e.priority}</priority>` : null,
    "  </url>",
  ]
    .filter(Boolean)
    .join("\n");
}

export function urlsetXml(entries: SitemapEntry[]): string {
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...entries.map(urlXml),
    `</urlset>`,
  ].join("\n");
}

export function sitemapIndexXml(files: string[]): string {
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...files.map((f) => `  <sitemap>\n    <loc>${SITE_ORIGIN}/${f}</loc>\n  </sitemap>`),
    `</sitemapindex>`,
  ].join("\n");
}
