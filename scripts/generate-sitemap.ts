// Wave S3 | Sitemap index + per-section sitemaps.
//
// Emits:
//   public/sitemap.xml            -> <sitemapindex> pointing at the shards
//   public/sitemap-marketing.xml  -> home + static marketing routes
//   public/sitemap-categories.xml -> /category/* + /category/*/*
//   public/sitemap-tools.xml      -> tool pages (registry + legacy flat)
//   public/sitemap-converters.xml -> /convert/{from-to} pSEO matrix
//   public/sitemap-workflows.xml  -> /workflows/*
//
// Only `indexable: true` registry entries are included. Legacy flat routes
// derived from src/lib/toolCategories stay in sitemap-tools.xml until they
// migrate into the SEO registry.

import { writeFileSync } from "fs";
import { resolve } from "path";
import { categories as legacyCategories } from "../src/lib/toolCategories";
import { converterPairs } from "../src/lib/converterPairs";
import { CATEGORIES } from "../src/seo/registry/categories";
import { TOOLS } from "../src/seo/registry/tools";
import { WORKFLOWS } from "../src/seo/registry/workflows";
import { toolSitemapEntries } from "../src/tools/registry";
import { url } from "../src/seo/urls";

const BASE = "https://thedoctools.lovable.app";
const NOW = new Date().toISOString().slice(0, 10);

interface Entry {
  path: string;
  lastmod?: string;
  changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: string;
}

const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ---------- Marketing / static ----------
const marketing: Entry[] = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/tools", changefreq: "weekly", priority: "0.9" },
  { path: "/workflows", changefreq: "weekly", priority: "0.8" },
  { path: "/workspace", changefreq: "weekly", priority: "0.7" },
  { path: "/docs", changefreq: "weekly", priority: "0.7" },
  { path: "/blog", changefreq: "weekly", priority: "0.7" },
  ...["reduce-pdf-file-size", "merge-pdf-files-guide", "pdf-to-word-guide", "ocr-explained", "compress-images-for-web"]
    .map((s) => ({ path: `/blog/${s}`, changefreq: "monthly" as const, priority: "0.6" })),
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

// ---------- Categories / subcategories (registry-driven) ----------
const categoryEntries: Entry[] = [];
for (const c of CATEGORIES) {
  categoryEntries.push({ path: `/category/${c.slug}`, changefreq: "weekly", priority: "0.8", lastmod: NOW });
  for (const s of c.subcategories) {
    categoryEntries.push({
      path: `/category/${c.slug}/${s.slug}`,
      changefreq: "weekly",
      priority: "0.7",
      lastmod: NOW,
    });
  }
}
// Legacy /tools/{category} hub (still shipped)
for (const c of legacyCategories) {
  categoryEntries.push({
    path: `/tools/${slugify(c.label)}`,
    changefreq: "weekly",
    priority: "0.6",
    lastmod: NOW,
  });
}

// ---------- Tools ----------
const seen = new Set<string>();
const toolEntries: Entry[] = [];

// 1) Registry tools -> canonical flat URL; nested aliases redirect client-side.
for (const t of TOOLS) {
  if (!t.indexable) continue;
  const cat = CATEGORIES.find((c) => c.id === t.categoryId);
  if (!cat) continue;
  const canonical = url.tool(cat, t);
  if (!seen.has(canonical)) {
    seen.add(canonical);
    toolEntries.push({ path: canonical, changefreq: "weekly", priority: "0.8", lastmod: t.updatedAt });
  }
}
// 2) Tools built on the src/tools/<slug>/ pattern
for (const e of toolSitemapEntries) {
  if (seen.has(e.path)) continue;
  seen.add(e.path);
  toolEntries.push({ ...e, lastmod: NOW });
}
// 3) Legacy flat tool routes not yet in registry
for (const cat of legacyCategories) {
  for (const tool of cat.tools) {
    if (seen.has(tool.href)) continue;
    seen.add(tool.href);
    toolEntries.push({
      path: tool.href,
      changefreq: "weekly",
      priority: tool.isPopular ? "0.7" : "0.5",
      lastmod: NOW,
    });
  }
}

// ---------- Converters ----------
const converterEntries: Entry[] = converterPairs.map((p) => ({
  path: `/convert/${p.slug}`,
  changefreq: "monthly",
  priority: "0.7",
  lastmod: NOW,
}));

// ---------- Workflows ----------
const workflowEntries: Entry[] = WORKFLOWS.filter((w) => w.indexable).map((w) => ({
  path: `/workflows/${w.slug}`,
  changefreq: "monthly",
  priority: "0.7",
  lastmod: w.updatedAt,
}));

// ---------- Emitters ----------
function urlXml(e: Entry) {
  return [
    "  <url>",
    `    <loc>${BASE}${e.path}</loc>`,
    `    <lastmod>${e.lastmod ?? NOW}</lastmod>`,
    e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
    e.priority ? `    <priority>${e.priority}</priority>` : null,
    "  </url>",
  ]
    .filter(Boolean)
    .join("\n");
}

function urlsetXml(entries: Entry[]) {
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...entries.map(urlXml),
    `</urlset>`,
  ].join("\n");
}

function sitemapIndexXml(shards: string[]) {
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...shards.map(
      (s) =>
        `  <sitemap>\n    <loc>${BASE}/${s}</loc>\n    <lastmod>${NOW}</lastmod>\n  </sitemap>`,
    ),
    `</sitemapindex>`,
  ].join("\n");
}

const shards: Array<[string, Entry[]]> = [
  ["sitemap-marketing.xml", marketing],
  ["sitemap-categories.xml", categoryEntries],
  ["sitemap-tools.xml", toolEntries],
  ["sitemap-converters.xml", converterEntries],
  ["sitemap-workflows.xml", workflowEntries],
];

for (const [file, entries] of shards) {
  writeFileSync(resolve("public", file), urlsetXml(entries));
}
writeFileSync(resolve("public/sitemap.xml"), sitemapIndexXml(shards.map(([f]) => f)));

const total = shards.reduce((n, [, e]) => n + e.length, 0);
console.log(
  `sitemap index + ${shards.length} shards written (${total} URLs total)`,
);
