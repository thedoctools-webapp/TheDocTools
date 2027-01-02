/**
 * Build-time prerender for tool routes.
 *
 * Vite ships a single index.html. Crawlers and AI assistants that do not run
 * JavaScript therefore see an empty shell. This script writes one static HTML
 * file per tool route into `dist/<path>/index.html`, with:
 *   - the title, description, canonical and structured data that the live
 *     page shows (src/seo/toolHead.ts), so both versions agree
 *   - the twelve content sections rendered as real HTML inside #root
 * It also writes category, converter, workflow and catalogue pages
 * (src/seo/pageHead.ts), gives every other site-map address its own
 * canonical, and writes forwarding pages for retired tools and for old-style
 * tool addresses (src/seo/oldToolAddresses.ts).
 *
 * React's createRoot clears the container on mount, so hydration is unaffected.
 *
 * Run: `bun scripts/prerender-tools.ts` (wired to `postbuild`).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { allTools } from "../src/lib/toolCategories";
import { RETIRED_TOOL_PATHS, RETIRED_TOOL_TARGET } from "../src/lib/retiredRoutes";
import { getToolContent, type GeneratedToolContent } from "../src/seo/toolContent";
import { getToolConfig } from "../src/tools/registry";
import { catalogToolHead, shownToolText } from "../src/seo/catalogToolHead";
import { listedPages } from "../src/seo/pageHead";
import { contentHead, articlePath, docPath, type PublishedContent } from "../src/seo/publishedContent";
import { renderEditorialMarkdown } from "../src/seo/contentMarkdown";
import { HOME_TITLE, HOME_DESCRIPTION } from "../src/lib/seoConfig";
import { categories } from "../src/lib/toolCategories";
import { slugifyCategory } from "../src/seo/pageHead";
import { oldToolAddresses } from "../src/seo/oldToolAddresses";
import { escapeHtml as esc, renderForwardingPage, renderPrerenderedPage } from "../src/seo/prerender";
import type { PrerenderInput } from "../src/seo/prerender";
import { applyMetadataOverride } from "../src/seo/metadataValidation";

const DIST = resolve("dist");
const ORIGIN = "https://thedoctools.lovable.app";

if (!existsSync(join(DIST, "index.html"))) {
  console.error("dist/index.html not found | run `vite build` first.");
  process.exit(1);
}
const shell = readFileSync(join(DIST, "index.html"), "utf8");
const staticBodies: Record<string, string> = JSON.parse(execFileSync("bun", ["scripts/render-marketing-pages.ts"], { encoding: "utf8" }));

const content: PublishedContent = JSON.parse(readFileSync(join(DIST, "seo/published-content.json"), "utf8"));
const done = new Set<string>();
const MAX_PRERENDER_PAGES = 5000;
function renderPage(input: PrerenderInput) {
  const row = content.overrides?.find((o) => `${ORIGIN}${o.path}` === input.canonical);
  const effective = input.title && input.description ? applyMetadataOverride({ ...input, title: input.title, description: input.description }, row) : input;
  return renderPrerenderedPage(shell, { ...effective,
    extraHead: [...(input.extraHead ?? []), ...(row?.robots ? [`<meta name="robots" content="${esc(row.robots)}" data-prerender="true" />`] : [])],
  });
}
function write(path: string, html: string) {
  if (!/^\/[a-z0-9\-/]*$/.test(path) || path.includes("..")) throw new Error("Invalid prerender path");
  if (done.size >= MAX_PRERENDER_PAGES) throw new Error("Prerender page limit exceeded");
  const dir = join(DIST, path.replace(/^\//, ""));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), html, "utf8");
  done.add(path);
}

function body(c: GeneratedToolContent, h1: string): string {
  const config = getToolConfig(c.slug);
  if (config?.compactPage) {
    const related = config.related
      .map((slug) => allTools.find((tool) => tool.href === `/${slug}`))
      .filter((tool): tool is (typeof allTools)[number] => Boolean(tool));
    return `<main>
  <h1>${esc(h1)}</h1>
  <p>${esc(c.subhead)}</p>
  <p>${esc(c.privacyNote)}</p>
  <nav aria-label="Related tools">
    <h2>Related tools</h2>
    <ul>${related.map((tool) => `<li><a href="${esc(tool.href)}">${esc(tool.title)}</a></li>`).join("")}</ul>
  </nav>
</main>`;
  }
  return `<main>
  <p>${esc(c.eyebrow)}</p>
  <h1>${esc(h1)}</h1>
  <p>${esc(c.subhead)}</p>
  <p>${esc(c.answer)}</p>
  <ul>${c.trustPills.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
  <h2>Why use ${esc(c.title)}</h2>
  <ul>${c.checklist.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
  <p>${esc(c.privacyNote)}</p>
  <h2>How to use ${esc(c.title)}</h2>
  <ol>${c.steps.map((s) => `<li><strong>${esc(s.title)}</strong> ${esc(s.text)}</li>`).join("")}</ol>
  <h2>Benefits</h2>
  ${c.benefits.map((b) => `<section><h3>${esc(b.title)}</h3><p>${esc(b.body)}</p></section>`).join("")}
  <h2>Who it is for</h2>
  ${c.personas.map((p) => `<section><h3>${esc(p.name)}</h3><p>${esc(p.body)}</p></section>`).join("")}
  <h2>How it works</h2>
  <p>${esc(c.mechanism)}</p>
  <h2>Frequently asked questions</h2>
  ${c.faqs.map((f) => `<section><h3>${esc(f.q)}</h3><p>${esc(f.a)}</p></section>`).join("")}
  <h2>Related tools</h2>
  <ul>${c.related.map((r) => `<li><a href="${r.href}">${esc(r.title)}</a> | ${esc(r.description)}</li>`).join("")}</ul>
  <p>Last updated: ${esc(c.updatedAt)}</p>
</main>`;
}

// Public editorial content comes from the same anonymous snapshot as the sitemap.
for (const p of [...content.articles, ...content.docs]) {
  const isArticle = !("section" in p);
  const path = isArticle ? articlePath(p) : docPath(p as PublishedContent["docs"][number]);
  const head = contentHead(p, path, isArticle);
  write(path, renderPage({ ...head, ogType: isArticle ? "article" : "website",
    body: `<main><article><a href="/${isArticle ? "blog" : "docs"}">${isArticle ? "All articles" : "Documentation"}</a><h1>${esc(p.title)}</h1>${p.author?.name ? `<p>By ${esc(p.author.name)}</p>` : ""}${renderEditorialMarkdown(p.body_mdx ?? "")}</article></main>`,
  }));
}
write("/", renderPage({ canonical: `${ORIGIN}/`, title: HOME_TITLE, description: HOME_DESCRIPTION,
  body: `<main><h1>${allTools.length} private tools. One spot.</h1><p>Convert, edit and manage PDFs, images and code with browser-based tools. No payment required.</p><h2>Client-side only</h2><p>File conversion runs on your device. Features that need your microphone, browser services or a network connection explain this on their tool page.</p><h2>Browse categories</h2><ul>${categories.map((c) => `<li><a href="/tools/${slugifyCategory(c.label)}">${esc(c.label)}</a></li>`).join("")}</ul><a href="/tools">Browse all tools</a><a href="/blog">Blog</a><a href="/docs">Documentation</a></main>`,
}));

// 1 | Tool pages: the same title, description, heading and structured data the live page shows.
let tools = 0;
for (const tool of allTools) {
  const shown = shownToolText(tool);
  const c = getToolContent(tool.href, shown.title, shown.description);
  if (!c) continue;
  const head = catalogToolHead(tool, c.faqs);
  write(
    tool.href,
    renderPage({
      canonical: head.canonical,
      title: head.title,
      description: head.description,
      jsonLd: head.jsonLd,
      body: body(c, head.h1),
    }),
  );
  tools++;
}

// 2 | Category, converter, workflow and catalogue pages.
let listed = 0;
for (const page of listedPages()) {
  if (done.has(page.path)) continue;
  if (page.path === "/blog") page.links = content.articles.map((p) => ({ href: articlePath(p), label: p.title }));
  if (page.path === "/docs") page.links = content.docs.map((p) => ({ href: docPath(p), label: p.title }));
  const links = page.links.length
    ? `\n  <ul>${page.links.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join("")}</ul>`
    : "";
  write(
    page.path,
    renderPage({
      canonical: `${ORIGIN}${page.path}`,
      title: page.title,
      description: page.description,
      body: staticBodies[page.path] ?? `<main>\n  <h1>${esc(page.h1)}</h1>\n  <p>${esc(page.description)}</p>${links}\n</main>`,
    }),
  );
  listed++;
}

// 3 | Every other address in the site map keeps the general title but names itself, not the homepage, as its address.
let addressOnly = 0;
for (const file of readdirSync(DIST).filter((f) => /^sitemap-.*\.xml$/.test(f))) {
  const xml = readFileSync(join(DIST, file), "utf8");
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const path = m[1].replace(ORIGIN, "") || "/";
    if (done.has(path)) continue;
    write(path, renderPage({ canonical: `${ORIGIN}${path}` }));
    addressOnly++;
  }
}

// 4 | Retired tools forward to the catalogue.
let retired = 0;
for (const path of RETIRED_TOOL_PATHS) {
  if (done.has(path)) continue;
  write(path, renderForwardingPage(shell, `${ORIGIN}${RETIRED_TOOL_TARGET}`));
  retired++;
}

// 5 | Old-style tool addresses forward to the tool's flat address.
let oldStyle = 0;
for (const o of oldToolAddresses()) {
  if (done.has(o.from)) continue;
  write(o.from, renderForwardingPage(shell, `${ORIGIN}${o.to}`, o.label));
  oldStyle++;
}

console.log(
  `Prerendered ${tools} tool pages, ${listed} hub pages, ${addressOnly} address-only pages, ${retired} retired-tool and ${oldStyle} old-address forwarding pages into dist/.`,
);
// Keep the administrator's report tied to this exact build, not a stale public snapshot.
execFileSync("python3", ["scripts/audit-prerendered.py", "--root", DIST, "--output", join(DIST, "seo/build-audit.json")], { stdio: "inherit" });
const audit = JSON.parse(readFileSync(join(DIST, "seo/build-audit.json"), "utf8"));
if (audit.issues.some((i: { severity: string }) => i.severity === "P1")) throw new Error("High-priority SEO build-output failures must be resolved before release.");
