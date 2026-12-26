// Writes the sitemap index and its shards into public/.
// What goes in them, and the rule for dates, lives in src/seo/sitemap.ts.
import { mkdirSync, writeFileSync } from "fs";
import { resolve } from "path";
import { sitemapIndexXml, sitemapShards, urlsetXml } from "../src/seo/sitemap";

import { readPublishedContent } from "./read-published-content";

const content = await readPublishedContent();
const shards = sitemapShards(content);
mkdirSync(resolve("public/seo"), { recursive: true });
writeFileSync(resolve("public/seo/published-content.json"), JSON.stringify(content));
for (const [file, entries] of shards) {
  writeFileSync(resolve("public", file), urlsetXml(entries));
}
writeFileSync(resolve("public/sitemap.xml"), sitemapIndexXml(shards.map(([f]) => f)));

const total = shards.reduce((n, [, e]) => n + e.length, 0);
console.log(`sitemap index + ${shards.length} shards written (${total} URLs total)`);
