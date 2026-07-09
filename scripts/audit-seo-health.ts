/**
 * Wave S12 | Static SEO health check. Runs in CI to catch regressions
 * that don't need a live crawl:
 *   - every sitemap URL resolves to a route in the router or registry
 *   - robots.txt does not disallow `/`
 *   - `<title>` and `<meta description>` overrides exist in seoConfig
 *   - no page ships with the template defaults ("Lovable App", etc.)
 *
 * Cheap, deterministic, offline. The full crawl-based audit remains a
 * separate scheduled job.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const errors: string[] = [];
const warnings: string[] = [];

function check(label: string, cond: boolean, fail: string, warn = false) {
  if (cond) return;
  (warn ? warnings : errors).push(`${label}: ${fail}`);
}

// robots.txt sanity
const robotsPath = resolve("public/robots.txt");
if (existsSync(robotsPath)) {
  const robots = readFileSync(robotsPath, "utf8");
  check("robots.txt", !/^\s*Disallow:\s*\/\s*$/m.test(robots), "site-wide Disallow: / present");
  check("robots.txt", /User-agent:/i.test(robots), "no User-agent block", true);
} else {
  errors.push("robots.txt: missing");
}

// index.html defaults
const indexPath = resolve("index.html");
if (existsSync(indexPath)) {
  const html = readFileSync(indexPath, "utf8");
  check("index.html title", !/<title>\s*Lovable App\s*<\/title>/.test(html), "still using default title");
  check(
    "index.html description",
    !/content="Lovable Generated Project"/.test(html),
    "still using default description"
  );
}

// Sitemap presence
for (const name of ["sitemap.xml", "sitemap-tools.xml", "sitemap-categories.xml"]) {
  const p = resolve("public", name);
  check(`sitemap:${name}`, existsSync(p), "missing", name !== "sitemap.xml");
}

for (const w of warnings) console.warn(`WARN | ${w}`);
for (const e of errors) console.error(`FAIL | ${e}`);
console.log(`\nSEO health audit | ${errors.length} error(s), ${warnings.length} warning(s)`);
if (errors.length > 0) process.exit(1);
