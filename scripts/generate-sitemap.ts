// Generates public/sitemap.xml from tool categories + static marketing routes.
// Runs via predev/prebuild npm scripts.

import { writeFileSync } from "fs";
import { resolve } from "path";
import { categories } from "../src/lib/toolCategories";

const BASE_URL = "https://thedoctools.lovable.app";

interface Entry {
  path: string;
  changefreq?: string;
  priority?: string;
}

const staticRoutes: Entry[] = [
  { path: "/", changefreq: "daily", priority: "1.0" },
  { path: "/tools", changefreq: "weekly", priority: "0.9" },
  { path: "/pricing", changefreq: "monthly", priority: "0.7" },
  { path: "/docs", changefreq: "weekly", priority: "0.7" },
  { path: "/blog", changefreq: "weekly", priority: "0.7" },
  { path: "/about", changefreq: "monthly", priority: "0.6" },
  { path: "/contact", changefreq: "monthly", priority: "0.5" },
  { path: "/careers", changefreq: "monthly", priority: "0.5" },
  { path: "/press", changefreq: "monthly", priority: "0.4" },
  { path: "/brand", changefreq: "monthly", priority: "0.4" },
  { path: "/changelog", changefreq: "weekly", priority: "0.6" },
  { path: "/roadmap", changefreq: "weekly", priority: "0.6" },
  { path: "/status", changefreq: "daily", priority: "0.5" },
  { path: "/help", changefreq: "monthly", priority: "0.6" },
  { path: "/tutorials", changefreq: "weekly", priority: "0.6" },
  { path: "/community", changefreq: "weekly", priority: "0.5" },
  { path: "/privacy", changefreq: "yearly", priority: "0.4" },
  { path: "/terms", changefreq: "yearly", priority: "0.4" },
  { path: "/cookies", changefreq: "yearly", priority: "0.3" },
  { path: "/gdpr", changefreq: "yearly", priority: "0.3" },
  { path: "/security", changefreq: "yearly", priority: "0.4" },
];

const toolEntries: Entry[] = [];
const seen = new Set<string>();
for (const cat of categories) {
  for (const tool of cat.tools) {
    if (seen.has(tool.href)) continue;
    seen.add(tool.href);
    toolEntries.push({
      path: tool.href,
      changefreq: "weekly",
      priority: tool.isPopular ? "0.8" : "0.6",
    });
  }
}

const entries = [...staticRoutes, ...toolEntries];

const xml = [
  `<?xml version="1.0" encoding="UTF-8"?>`,
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
  ...entries.map((e) =>
    [
      `  <url>`,
      `    <loc>${BASE_URL}${e.path}</loc>`,
      e.changefreq ? `    <changefreq>${e.changefreq}</changefreq>` : null,
      e.priority ? `    <priority>${e.priority}</priority>` : null,
      `  </url>`,
    ]
      .filter(Boolean)
      .join("\n")
  ),
  `</urlset>`,
].join("\n");

writeFileSync(resolve("public/sitemap.xml"), xml);
console.log(`sitemap.xml written (${entries.length} entries)`);
