import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TOOLS } from "./registry/tools";
import { WORKFLOWS } from "./registry/workflows";
import { sitemapIndexXml, sitemapShards, urlXml, urlsetXml } from "./sitemap";
import type { PublishedContent } from "./publishedContent";

const shards = sitemapShards();
const all = shards.flatMap(([, entries]) => entries);
const shard = (file: string) => shards.find(([f]) => f === file)![1];

describe("sitemap dates", () => {
  it("come only from a page's own recorded date, never the build date", () => {
    const recorded = new Set([...TOOLS.map((t) => t.updatedAt), ...WORKFLOWS.map((w) => w.updatedAt)]);
    const dated = all.filter((e) => e.lastmod);
    expect(dated.length).toBeGreaterThan(0);
    for (const e of dated) expect(recorded.has(e.lastmod!)).toBe(true);
    for (const file of ["src/seo/sitemap.ts", "scripts/generate-sitemap.ts"]) {
      expect(readFileSync(file, "utf8")).not.toMatch(/new Date|Date\.now/);
    }
  });

  it("are left out for pages with no recorded date", () => {
    for (const file of ["sitemap-marketing.xml", "sitemap-categories.xml", "sitemap-converters.xml"]) {
      for (const e of shard(file)) expect(e.lastmod).toBeUndefined();
    }
    expect(urlXml({ path: "/about", changefreq: "monthly" })).not.toContain("<lastmod>");
    expect(urlXml({ path: "/x", lastmod: "2026-07-09" })).toContain("<lastmod>2026-07-09</lastmod>");
    expect(sitemapIndexXml(shards.map(([f]) => f))).not.toContain("<lastmod>");
  });
});

describe("sitemap addresses", () => {
  it("derives article and documentation addresses and dates from published content and excludes active noindex overrides", () => {
    const p = { slug: "actual-guide", title: "Actual guide", excerpt: null, body_mdx: "Actual text", published_at: null, updated_at: "2026-12-20T00:00:00Z", reading_time_min: null, seo_title: null, seo_description: null };
    const content: PublishedContent = { articles: [p], docs: [{ ...p, section: { slug: "getting-started", name: "Getting started" } }], overrides: [{ path: "/compress-pdf", title: null, description: null, canonical_url: null, robots: "noindex,follow", og_image: null, is_active: true }] };
    const entries = sitemapShards(content).flatMap(([, rows]) => rows);
    expect(entries).toContainEqual(expect.objectContaining({ path: "/blog/actual-guide", lastmod: "2026-12-20" }));
    expect(entries).toContainEqual(expect.objectContaining({ path: "/docs/getting-started/actual-guide", lastmod: "2026-12-20" }));
    expect(entries.some((e) => e.path === "/compress-pdf")).toBe(false);
    expect(entries.some((e) => e.path === "/blog/reduce-pdf-file-size")).toBe(false);
  });
  it("list each page once, in canonical form", () => {
    const paths = all.map((e) => e.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const p of paths) {
      expect(p).toMatch(/^\/[a-z0-9\-/]*$/);
      if (p !== "/") expect(p.endsWith("/")).toBe(false);
    }
  });

  it("leave out pages that are hidden from search or need sign-in", () => {
    const hidden = ["/workspace", "/dashboard", "/admin", "/login", "/register", "/profile", "/settings", "/internal", "/search"];
    for (const e of all) {
      for (const h of hidden) expect(e.path === h || e.path.startsWith(`${h}/`)).toBe(false);
    }
  });

  it("use the flat tool address, not the old nested one", () => {
    for (const e of shard("sitemap-tools.xml")) expect(e.path).toMatch(/^\/[a-z0-9-]+$/);
    expect(urlsetXml(shard("sitemap-tools.xml"))).toContain("<loc>https://thedoctools.lovable.app/compress-pdf</loc>");
  });
});
