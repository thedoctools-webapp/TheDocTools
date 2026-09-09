/**
 * Build-time prerender for tool routes.
 *
 * Vite ships a single index.html. Crawlers and AI assistants that do not run
 * JavaScript therefore see an empty shell. This script writes one static HTML
 * file per tool route into `dist/<path>/index.html`, with:
 *   - route-specific <title>, meta description, canonical, og/twitter tags
 *   - the JSON-LD graph (SoftwareApplication + BreadcrumbList + FAQPage)
 *   - the twelve content sections rendered as real HTML inside #root
 *
 * React's createRoot clears the container on mount, so hydration is unaffected.
 *
 * Run: `bun scripts/prerender-tools.ts` (wired to `postbuild`).
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { allTools } from "../src/lib/toolCategories";
import { getToolContent, type GeneratedToolContent } from "../src/seo/toolContent";

const DIST = resolve("dist");
const ORIGIN = "https://thedoctools.lovable.app";

if (!existsSync(join(DIST, "index.html"))) {
  console.error("dist/index.html not found | run `vite build` first.");
  process.exit(1);
}
const shell = readFileSync(join(DIST, "index.html"), "utf8");

const esc = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function head(c: GeneratedToolContent, path: string): string {
  const canonical = `${ORIGIN}${path}`;
  const graph = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": ["SoftwareApplication", "WebApplication"],
        name: c.title,
        description: c.metaDescription,
        url: canonical,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Any (browser-based)",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        isAccessibleForFree: true,
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "Tools", item: `${ORIGIN}/tools` },
          { "@type": "ListItem", position: 3, name: c.title, item: canonical },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: c.faqs.map((f) => ({
          "@type": "Question",
          name: f.q,
          acceptedAnswer: { "@type": "Answer", text: f.a },
        })),
      },
    ],
  };
  return [
    `<title>${esc(c.metaTitle)}</title>`,
    `<meta name="description" content="${esc(c.metaDescription)}" />`,
    `<link rel="canonical" href="${canonical}" />`,
    `<meta property="og:title" content="${esc(c.metaTitle)}" />`,
    `<meta property="og:description" content="${esc(c.metaDescription)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<script type="application/ld+json">${JSON.stringify(graph)}</script>`,
  ].join("\n    ");
}

function body(c: GeneratedToolContent): string {
  return `<main>
  <p>${esc(c.eyebrow)}</p>
  <h1>${esc(c.h1)}</h1>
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

let written = 0;
for (const tool of allTools) {
  const c = getToolContent(tool.href, tool.title, tool.description);
  if (!c) continue;
  let html = shell;
  // Strip shell head tags we replace per route.
  html = html
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+name="description"[^>]*>/i, "")
    .replace(/<link\s+rel="canonical"[^>]*>/i, "")
    .replace(/<meta\s+property="og:(title|description|type|url)"[^>]*>/gi, "");
  html = html.replace("</head>", `    ${head(c, tool.href)}\n  </head>`);
  html = html.replace(
    /<div id="root">[\s\S]*?<\/div>/,
    `<div id="root">${body(c)}</div>`,
  );
  const dir = join(DIST, tool.href.replace(/^\//, ""));
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "index.html"), html, "utf8");
  written++;
}

console.log(`Prerendered ${written} tool pages into dist/.`);
