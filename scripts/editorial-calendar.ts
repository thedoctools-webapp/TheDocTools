/**
 * D+90 | Editorial calendar generator.
 *
 * Picks the next 10 tools to work on this week, prioritized by:
 *   1. seed status (indexable first)
 *   2. missing sections count (desc)
 *   3. updatedAt age (older first)
 *
 * Writes docs/content/reports/this-week.md. Run manually or in CI weekly.
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { TOOLS } from "../src/seo/registry/tools";

const OUT = "docs/content/reports";
mkdirSync(OUT, { recursive: true });

interface Slot {
  id: string;
  status: string;
  category: string;
  missing: number;
  age: number;
  reason: string;
}

const REQUIRED = ["hero.valueProps", "benefits", "useCases", "bestPractices", "troubleshooting", "expandedFaqs", "privacyNote", "accessibilityNote", "author"] as const;

const today = new Date();
const slots: Slot[] = TOOLS.map((t) => {
  const c = t.content;
  let missing = 0;
  if (!c?.hero?.valueProps?.length) missing++;
  if (!c?.benefits?.length) missing++;
  if (!c?.useCases?.length) missing++;
  if (!c?.bestPractices?.length) missing++;
  if (!c?.troubleshooting?.length) missing++;
  if (!c?.expandedFaqs?.length) missing++;
  if (!c?.privacyNote) missing++;
  if (!c?.accessibilityNote) missing++;
  if (!c?.author) missing++;
  const age = Math.floor((today.getTime() - new Date(t.updatedAt).getTime()) / 86_400_000);
  const status = c?.status ?? "seed";
  const reason =
    status === "seed" ? "seed -> expanded" : missing >= 3 ? `fill ${missing} missing sections` : status === "expanded" ? "expanded -> gold" : "refresh";
  return { id: t.id, status, category: t.categoryId, missing, age, reason };
});

const rank = (s: Slot) =>
  (s.status === "seed" ? 0 : s.status === "expanded" ? 1 : 2) * 1000 - s.missing * 10 - s.age / 30;

const week = slots.sort((a, b) => rank(a) - rank(b)).slice(0, 10);

const lines = [
  "# This week's editorial calendar",
  "",
  `Generated ${today.toISOString().slice(0, 10)}. Cadence target: 10 slots per week.`,
  "",
  "| # | Tool | Category | Status | Missing | Age (d) | Action |",
  "|--:|---|---|---|--:|--:|---|",
  ...week.map((s, i) => `| ${i + 1} | ${s.id} | ${s.category} | ${s.status} | ${s.missing} | ${s.age} | ${s.reason} |`),
  "",
  "Owners: see `docs/content/owners.md`. Definition of done: see `docs/content/editorial-calendar.md`.",
];
writeFileSync(`${OUT}/this-week.md`, lines.join("\n"));
console.log(`editorial calendar | 10 slots written to ${OUT}/this-week.md`);
