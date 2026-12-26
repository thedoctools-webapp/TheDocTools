import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allTools } from "@/lib/toolCategories";
import { getPageSEO, getToolPageSEO, HOME_DESCRIPTION, HOME_TITLE } from "@/lib/seoConfig";
import { RETIRED_TOOL_PATHS } from "@/lib/retiredRoutes";
import { getToolContent } from "./toolContent";
import { toolHead } from "./toolHead";
import { catalogToolHead, shownToolText } from "./catalogToolHead";
import { listedPages } from "./pageHead";
import { sitemapShards } from "./sitemap";
import { renderForwardingPage, renderPrerenderedPage } from "./prerender";

const shell = readFileSync("index.html", "utf8");
const ORIGIN = "https://thedoctools.lovable.app";
const count = (html: string, re: RegExp) => (html.match(re) ?? []).length;

describe("fallback page", () => {
  it("does not claim to be the homepage", () => {
    expect(shell).not.toMatch(/rel="canonical"/);
    expect(shell).not.toMatch(/property="og:url"/);
  });
});

describe("home page and pages with no text of their own", () => {
  it("show the same title and description the fallback page serves", () => {
    const esc = (v: string) => v.replace(/&/g, "&amp;");
    expect(shell).toContain(`<title>${esc(HOME_TITLE)}</title>`);
    expect(shell).toContain(`<meta name="description" content="${HOME_DESCRIPTION}">`);
    expect(getPageSEO("/")).toEqual({ title: HOME_TITLE, description: HOME_DESCRIPTION });
    expect(getPageSEO("/no-entry-for-this")).toEqual({ title: HOME_TITLE, description: HOME_DESCRIPTION });
  });

  it("do not list a page that is marked not for indexing", () => {
    const listed = sitemapShards().flatMap(([, entries]) => entries.map((e) => e.path));
    expect(listed).not.toContain("/workspace");
  });
});

describe("tool pages", () => {
  it("use the live page's title, description and heading in the build-time copy", () => {
    for (const tool of allTools) {
      const shown = shownToolText(tool);
      const live = getToolPageSEO(tool.href, shown.title, shown.description);
      const head = catalogToolHead(tool);
      expect(head.title).toBe(live.title);
      expect(head.description).toBe(live.description);
      expect(head.h1).toBe(shown.title);
      expect(head.canonical).toBe(`${ORIGIN}${tool.href}`);
    }
  });

  it("carry one title, one canonical and one block of each structured-data type", () => {
    const tool = allTools[0];
    const faqs = getToolContent(tool.href, tool.title, tool.description)!.faqs;
    const head = toolHead(tool.href, tool.title, tool.description, faqs);
    const html = renderPrerenderedPage(shell, { ...head, body: `<main><h1>${head.h1}</h1></main>` });
    expect(count(html, /<title>/g)).toBe(1);
    expect(count(html, /<meta\s+name="description"/g)).toBe(1);
    expect(count(html, /rel="canonical"/g)).toBe(1);
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}${tool.href}"`);
    expect(count(html, /"@type":"FAQPage"/g)).toBe(1);
    expect(count(html, /"BreadcrumbList"/g)).toBe(1);
    expect(count(html, /"SoftwareApplication"/g)).toBe(1);
    expect(count(html, /<h1>/g)).toBe(1);
  });

  it("leave the questions block out when the page shows no questions", () => {
    const graph = toolHead("/x", "X", "Does x.").jsonLd["@graph"] as { "@type": unknown }[];
    expect(graph.some((g) => g["@type"] === "FAQPage")).toBe(false);
  });

  it("mark build-time structured data so the live app removes it", () => {
    const html = renderPrerenderedPage(shell, { canonical: `${ORIGIN}/x`, jsonLd: { a: "</script><b>" } });
    expect(html).toContain('<script type="application/ld+json" data-prerender="true">');
    expect(html).not.toContain("</script><b>");
  });
});

describe("category, converter and workflow pages", () => {
  const pages = listedPages();

  it("each have their own address, title, description and heading", () => {
    expect(pages.length).toBeGreaterThan(90);
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
    for (const p of pages) {
      expect(p.path.startsWith("/")).toBe(true);
      expect(p.title.length).toBeGreaterThan(5);
      expect(p.description.length).toBeGreaterThan(20);
      expect(p.h1.length).toBeGreaterThan(2);
      const html = renderPrerenderedPage(shell, { canonical: `${ORIGIN}${p.path}`, title: p.title, description: p.description });
      expect(count(html, /rel="canonical"/g)).toBe(1);
      expect(html).toContain(`href="${ORIGIN}${p.path}"`);
      expect(count(html, /<title>/g)).toBe(1);
    }
  });
});

describe("pages without their own build-time text", () => {
  it("writes one article social image and escapes script-closing text", () => {
    const html = renderPrerenderedPage(shell, { canonical: `${ORIGIN}/blog/guide`, title: "Guide", description: "A real guide", ogType: "article", ogImage: `${ORIGIN}/picture.jpg`, jsonLd: { "@type": "Article", headline: "</script><script>bad</script>" } });
    expect(count(html, /property="og:image"/g)).toBe(1);
    expect(count(html, /name="twitter:image"/g)).toBe(1);
    expect(html).toContain('property="og:type" content="article"');
    expect(html).not.toContain("</script><script>bad");
  });
  it("keep the general title but name their own address", () => {
    const html = renderPrerenderedPage(shell, { canonical: `${ORIGIN}/about` });
    expect(count(html, /<title>/g)).toBe(1);
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/about"`);
    expect(html).toContain(`<meta property="og:url" content="${ORIGIN}/about"`);
  });
});

describe("retired tools", () => {
  it("forward to the catalogue and are not live tools", () => {
    expect(RETIRED_TOOL_PATHS.length).toBe(27);
    const live = new Set(allTools.map((t) => t.href));
    for (const path of RETIRED_TOOL_PATHS) expect(live.has(path)).toBe(false);
    const html = renderForwardingPage(shell, `${ORIGIN}/tools`);
    expect(html).toContain(`<meta http-equiv="refresh" content="0; url=${ORIGIN}/tools"`);
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/tools"`);
  });
});
