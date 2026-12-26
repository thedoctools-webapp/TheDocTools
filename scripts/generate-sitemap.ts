// Writes the sitemap index and its shards into public/.
// What goes in them, and the rule for dates, lives in src/seo/sitemap.ts.
import { writeFileSync } from "fs";
import { resolve } from "path";
import { sitemapIndexXml, sitemapShards, urlsetXml } from "../src/seo/sitemap";

const shards = sitemapShards();
for (const [file, entries] of shards) {
  writeFileSync(resolve("public", file), urlsetXml(entries));
}
writeFileSync(resolve("public/sitemap.xml"), sitemapIndexXml(shards.map(([f]) => f)));

const total = shards.reduce((n, [, e]) => n + e.length, 0);
console.log(`sitemap index + ${shards.length} shards written (${total} URLs total)`);
