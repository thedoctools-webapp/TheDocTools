/**
 * Audits the generated twelve-section copy for every tool route.
 *
 * Checks:
 *   - H1 <= 60 chars, meta title <= 60, meta description <= 155
 *   - answer block is 40-60 words
 *   - required sections are non-empty (pills, checklist, steps, benefits,
 *     personas, mechanism, faqs, related)
 *   - no sentence and no FAQ answer is shared between two tool pages
 *
 * Run: bun scripts/audit-tool-content.ts
 */
import { allTools } from "../src/lib/toolCategories";
import { getToolContent } from "../src/seo/toolContent";

const errors: string[] = [];
const sentenceOwner = new Map<string, string>();
const faqOwner = new Map<string, string>();

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const sentences = (s: string) =>
  s.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => words(x) >= 6);

let audited = 0;

for (const tool of allTools) {
  const c = getToolContent(tool.href, tool.title, tool.description);
  if (!c) {
    errors.push(`${tool.href}: no generated content`);
    continue;
  }
  audited++;
  const at = (msg: string) => errors.push(`${tool.href}: ${msg}`);

  if (c.h1.length > 60) at(`h1 is ${c.h1.length} chars (max 60)`);
  if (c.metaTitle.length > 60) at(`meta title is ${c.metaTitle.length} chars (max 60)`);
  if (c.metaDescription.length > 155) at(`meta description is ${c.metaDescription.length} chars (max 155)`);

  const aw = words(c.answer);
  if (aw < 40 || aw > 60) at(`answer block is ${aw} words (need 40-60)`);

  const required: Array<[string, unknown[]]> = [
    ["trustPills", c.trustPills],
    ["checklist", c.checklist],
    ["steps", c.steps],
    ["benefits", c.benefits],
    ["personas", c.personas],
    ["faqs", c.faqs],
    ["related", c.related],
  ];
  for (const [name, arr] of required) if (arr.length === 0) at(`${name} is empty`);
  if (!c.mechanism.trim()) at("mechanism is empty");

  const prose = [c.answer, c.mechanism, ...c.checklist, ...c.benefits.map((b) => b.body), ...c.personas.map((p) => p.body)];
  for (const sentence of prose.flatMap(sentences)) {
    const key = sentence.toLowerCase();
    const owner = sentenceOwner.get(key);
    if (owner && owner !== tool.href) at(`duplicate sentence shared with ${owner}: "${sentence.slice(0, 70)}..."`);
    else sentenceOwner.set(key, tool.href);
  }
  for (const f of c.faqs) {
    const key = f.a.toLowerCase();
    const owner = faqOwner.get(key);
    if (owner && owner !== tool.href) at(`duplicate FAQ answer shared with ${owner}: "${f.q}"`);
    else faqOwner.set(key, tool.href);
  }
}

console.log(`Audited ${audited} tool pages.`);
if (errors.length) {
  console.error(`\n${errors.length} content issue(s):`);
  for (const e of errors.slice(0, 60)) console.error(` - ${e}`);
  if (errors.length > 60) console.error(` ...and ${errors.length - 60} more`);
  process.exit(1);
}
console.log("All generated tool content passes the audit.");
