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
import { allTools } from "../src/lib/toolCategories";
import { RETIRED_TOOL_PATHS, RETIRED_TOOL_TARGET } from "../src/lib/retiredRoutes";
import { getToolContent, type GeneratedToolContent } from "../src/seo/toolContent";
import { catalogToolHead, shownToolText } from "../src/seo/catalogToolHead";
import { listedPages } from "../src/seo/pageHead";
import { oldToolAddresses } from "../src/seo/oldToolAddresses";
import { escapeHtml as esc, renderForwardingPage, renderPrerenderedPage } from "../src/seo/prerender";

const DIST = resolve("dist");
const ORIGIN = "https://thedoctools.lovable.app";

if (!existsSync(join(DIST, "index.html"))) {
  console.error("dist/index.html not found | run `vite build` first.");
  process.exit(1);
}
const shell = readFileSync(join(DIST, "index.html"), "utf8");

const done = new Set<string>(["/"]);
function write(path: string, html: string) {
  const dir = join(DIST, path.replace(/^\//, ""));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), html, "utf8");
  done.add(path);
}

function body(c: GeneratedToolContent, h1: string): string {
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

// 1 | Tool pages: the same title, description, heading and structured data the live page shows.
let tools = 0;
for (const tool of allTools) {
  const shown = shownToolText(tool);
  const c = getToolContent(tool.href, shown.title, shown.description);
  if (!c) continue;
  const head = catalogToolHead(tool, c.faqs);
  write(
    tool.href,
    renderPrerenderedPage(shell, {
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
  const links = page.links.length
    ? `\n  <ul>${page.links.map((l) => `<li><a href="${esc(l.href)}">${esc(l.label)}</a></li>`).join("")}</ul>`
    : "";
  write(
    page.path,
    renderPrerenderedPage(shell, {
      canonical: `${ORIGIN}${page.path}`,
      title: page.title,
      description: page.description,
      body: `<main>\n  <h1>${esc(page.h1)}</h1>\n  <p>${esc(page.description)}</p>${links}\n</main>`,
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
    write(path, renderPrerenderedPage(shell, { canonical: `${ORIGIN}${path}` }));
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
