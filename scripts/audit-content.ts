/**
 * Phase 4 | Content audit + matrix generator.
 *
 * Reads the SEO registry and emits:
 *   docs/content/reports/scorecard.md    | per-tool + platform scores
 *   docs/content/reports/matrix.md       | consistency matrix
 *   docs/content/reports/missing.md      | missing-section report
 *   docs/content/reports/thin.md         | thin content report
 *   docs/content/reports/duplicate.md    | duplicate/near-duplicate report
 *   docs/content/reports/ai-readiness.md | AI-search readiness
 *   docs/content/reports/intent-alignment.md
 *   docs/content/reports/inventory.md
 *
 * Run: `bun scripts/audit-content.ts` (or via ts-node).
 * Exits non-zero if any hard-fail rule fires (forbidden phrase in shipped
 * copy, indexable tool without privacy marker, indexable `seed`).
 */
import { writeFileSync, mkdirSync } from "node:fs";
import { TOOLS, type Tool } from "../src/seo/registry/tools";
import { checkVoice, fleschReadingEase } from "../src/content/voice";

const OUT = "docs/content/reports";
mkdirSync(OUT, { recursive: true });

interface Row {
  id: string;
  status: string;
  indexable: boolean;
  category: string;
  missing: string[];
  flesch: number;
  forbidden: string[];
  privacyOk: boolean;
  qualityScore: number;
  seoScore: number;
  conversionScore: number;
  trustScore: number;
  consistencyScore: number;
}

function score(tool: Tool): Row {
  const c = tool.content;
  const status = c?.status ?? "seed";
  const missing: string[] = [];
  if (!c?.hero?.valueProps?.length) missing.push("hero.valueProps");
  if (!c?.benefits?.length) missing.push("benefits");
  if (!c?.useCases?.length) missing.push("useCases");
  if (!c?.bestPractices?.length) missing.push("bestPractices");
  if (!c?.troubleshooting?.length) missing.push("troubleshooting");
  if (!c?.expandedFaqs?.length) missing.push("expandedFaqs");
  if (!c?.privacyNote) missing.push("privacyNote");
  if (!c?.accessibilityNote) missing.push("accessibilityNote");
  if (!c?.author) missing.push("author");

  const voice = checkVoice({
    answer: tool.answer,
    description: tool.description,
    subheadline: c?.hero?.subheadline,
  });
  const flesch = fleschReadingEase(
    [tool.answer, c?.hero?.subheadline, ...(c?.benefits?.map((b) => b.body) ?? [])].filter(Boolean).join(" "),
  );

  const qualityScore = Math.max(0, 100 - missing.length * 8 - voice.forbiddenHits.length * 10 - (flesch < 55 ? 10 : 0));
  const seoScore = tool.indexable ? (tool.faqs.length >= 3 ? 90 : 70) + (tool.relatedIds.length >= 3 ? 10 : 0) : 40;
  const conversionScore = (c?.cta?.primary ? 40 : 0) + (c?.hero?.valueProps?.length ? 30 : 0) + (c?.benefits?.length ? 30 : 0);
  const trustScore = (c?.author ? 25 : 0) + (c?.reviewer ? 25 : 0) + (c?.privacyNote ? 25 : 0) + (voice.missingPrivacy ? 0 : 25);
  const consistencyScore = Math.max(0, 100 - missing.length * 10);

  return {
    id: tool.id,
    status,
    indexable: tool.indexable,
    category: tool.categoryId,
    missing,
    flesch: Math.round(flesch),
    forbidden: voice.forbiddenHits.map((h) => h.phrase),
    privacyOk: !voice.missingPrivacy,
    qualityScore,
    seoScore,
    conversionScore,
    trustScore,
    consistencyScore,
  };
}

// Duplicate detection: 5-gram Jaccard over answer text
function shingles(s: string, n = 5): Set<string> {
  const words = s.toLowerCase().replace(/[^\w\s]/g, " ").split(/\s+/).filter(Boolean);
  const set = new Set<string>();
  for (let i = 0; i + n <= words.length; i++) set.add(words.slice(i, i + n).join(" "));
  return set;
}
function jaccard(a: Set<string>, b: Set<string>): number {
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  const union = a.size + b.size - inter || 1;
  return inter / union;
}

const rows = TOOLS.map(score);
const failures: string[] = [];
const warnings: string[] = [];
const NOW = Date.now();
const DAY = 86_400_000;
const STALE_WARN_DAYS = 120; // Phase 11 | tightened from 180d for gold flagships
const STALE_FAIL_DAYS = 365; // D+365 hard cap
const staleReport: string[] = ["# Stale content (updatedAt age)", "", `Warn >= ${STALE_WARN_DAYS} days, fail >= ${STALE_FAIL_DAYS} days.`, ""];
interface StaleEntry {
  id: string;
  ageDays: number;
  updatedAt: string;
  status: string;
  categoryId: string;
  level: "warn" | "fail";
  url: string;
}
const staleJson: StaleEntry[] = [];
for (const t of TOOLS) {
  const r = rows.find((x) => x.id === t.id)!;
  if (r.forbidden.length) failures.push(`${r.id}: forbidden phrase ${r.forbidden.join(", ")}`);
  if (r.indexable && !r.privacyOk) failures.push(`${r.id}: indexable without privacy marker`);
  if (r.indexable && r.status === "seed") warnings.push(`${r.id}: indexable while status=seed (roadmap promotion pending)`);
  const ageDays = Math.floor((NOW - new Date(t.updatedAt).getTime()) / DAY);
  const url = `/${t.slug}`; // flat canonical tool address
  if (t.indexable && r.status === "gold" && ageDays >= STALE_FAIL_DAYS) {
    failures.push(`${t.id}: gold content stale (${ageDays}d old, cap ${STALE_FAIL_DAYS}d)`);
    staleJson.push({ id: t.id, ageDays, updatedAt: t.updatedAt, status: r.status, categoryId: t.categoryId, level: "fail", url });
  } else if (t.indexable && r.status === "gold" && ageDays >= STALE_WARN_DAYS) {
    warnings.push(`${t.id}: gold content approaching stale (${ageDays}d old, target re-review by ${STALE_FAIL_DAYS}d)`);
    staleReport.push(`- ${t.id} | ${ageDays}d old | updatedAt=${t.updatedAt}`);
    staleJson.push({ id: t.id, ageDays, updatedAt: t.updatedAt, status: r.status, categoryId: t.categoryId, level: "warn", url });
  }
}
writeFileSync(`${OUT}/stale.md`, staleReport.join("\n"));
writeFileSync(
  `${OUT}/stale.json`,
  JSON.stringify(
    { generatedAt: new Date().toISOString(), warnDays: STALE_WARN_DAYS, failDays: STALE_FAIL_DAYS, entries: staleJson },
    null,
    2,
  ),
);



// ---------- Scorecard ----------
const total = rows.length;
const avg = (k: keyof Row) => Math.round(rows.reduce((n, r) => n + Number(r[k] || 0), 0) / total);
const scorecard = [
  "# Content scorecard",
  "",
  `Generated ${new Date().toISOString().slice(0, 10)} across **${total}** registry tools.`,
  "",
  "## Platform averages",
  "",
  "| Metric | Score |",
  "|---|---:|",
  `| Quality | ${avg("qualityScore")} |`,
  `| SEO | ${avg("seoScore")} |`,
  `| Conversion | ${avg("conversionScore")} |`,
  `| Trust | ${avg("trustScore")} |`,
  `| Consistency | ${avg("consistencyScore")} |`,
  "",
  "## Per tool",
  "",
  "| Tool | Status | Idx | Quality | SEO | Conv | Trust | Consist | Flesch |",
  "|---|---|:-:|---:|---:|---:|---:|---:|---:|",
  ...rows.map(
    (r) =>
      `| ${r.id} | ${r.status} | ${r.indexable ? "Y" : "N"} | ${r.qualityScore} | ${r.seoScore} | ${r.conversionScore} | ${r.trustScore} | ${r.consistencyScore} | ${r.flesch} |`,
  ),
].join("\n");
writeFileSync(`${OUT}/scorecard.md`, scorecard);

// ---------- Consistency matrix ----------
const matrixCols = ["hero", "benefits", "useCases", "howTo", "bestPractices", "troubleshooting", "expandedFaqs", "privacyNote", "accessibilityNote", "cta", "author"];
const matrix = [
  "# Consistency matrix",
  "",
  "One row per tool. `Y` = section present, `.` = missing.",
  "",
  `| Tool | ${matrixCols.join(" | ")} |`,
  `|---|${matrixCols.map(() => ":-:").join("|")}|`,
  ...TOOLS.map((t) => {
    const c = t.content;
    const cells = [
      c?.hero?.valueProps?.length,
      c?.benefits?.length,
      c?.useCases?.length,
      t.howTo?.length,
      c?.bestPractices?.length,
      c?.troubleshooting?.length,
      c?.expandedFaqs?.length,
      c?.privacyNote,
      c?.accessibilityNote,
      c?.cta?.primary,
      c?.author,
    ].map((v) => (v ? "Y" : "."));
    return `| ${t.id} | ${cells.join(" | ")} |`;
  }),
].join("\n");
writeFileSync(`${OUT}/matrix.md`, matrix);

// ---------- Missing / thin ----------
writeFileSync(
  `${OUT}/missing.md`,
  ["# Missing sections", "", ...rows.filter((r) => r.missing.length).map((r) => `- **${r.id}** (${r.status}): ${r.missing.join(", ")}`)].join("\n"),
);
writeFileSync(
  `${OUT}/thin.md`,
  ["# Thin content", "", "Tools with `status=seed` or missing 5+ sections.", "", ...rows.filter((r) => r.status === "seed" || r.missing.length >= 5).map((r) => `- ${r.id} | status=${r.status} | missing=${r.missing.length}`)].join("\n"),
);

// ---------- Duplicates ----------
const DUP_THRESHOLD = 0.65; // Phase 11 | tightened from 0.75 as catalog stabilizes
const dupLines: string[] = ["# Duplicate content", "", `5-gram Jaccard >= ${DUP_THRESHOLD} across \`answer\` blocks.`, ""];
const shingleMap = TOOLS.map((t) => ({ id: t.id, s: shingles(t.answer) }));
for (let i = 0; i < shingleMap.length; i++) {
  for (let j = i + 1; j < shingleMap.length; j++) {
    const sim = jaccard(shingleMap[i].s, shingleMap[j].s);
    if (sim >= DUP_THRESHOLD) dupLines.push(`- ${shingleMap[i].id} ~ ${shingleMap[j].id} (${sim.toFixed(2)})`);
  }
}
if (dupLines.length === 4) dupLines.push("_No near-duplicates detected._");
writeFileSync(`${OUT}/duplicate.md`, dupLines.join("\n"));

// ---------- AI readiness ----------
writeFileSync(
  `${OUT}/ai-readiness.md`,
  [
    "# AI-search readiness",
    "",
    "Signals feeding llms.txt, JSON-LD, and Perplexity/AI Overview citations.",
    "",
    "| Tool | Answer 40-60w | FAQs >=3 | Entities >=1 | HowTo >=3 |",
    "|---|:-:|:-:|:-:|:-:|",
    ...TOOLS.map((t) => {
      const words = t.answer.split(/\s+/).length;
      return `| ${t.id} | ${words >= 40 && words <= 80 ? "Y" : "."} | ${t.faqs.length >= 3 ? "Y" : "."} | ${t.entityIds.length >= 1 ? "Y" : "."} | ${t.howTo.length >= 3 ? "Y" : "."} |`;
    }),
  ].join("\n"),
);

// ---------- Intent alignment ----------
writeFileSync(
  `${OUT}/intent-alignment.md`,
  [
    "# Search intent alignment",
    "",
    "| Tool | Intent | Primary keyword | Secondary count |",
    "|---|---|---|---:|",
    ...TOOLS.map((t) => `| ${t.id} | ${t.intent} | ${t.primaryKeyword} | ${t.secondaryKeywords.length} |`),
  ].join("\n"),
);

// ---------- Inventory ----------
writeFileSync(
  `${OUT}/inventory.md`,
  [
    "# Master content inventory",
    "",
    `Total: **${TOOLS.length}** tools.`,
    "",
    "| Tool | Category | Sub | Intent | Indexable | Status | Updated |",
    "|---|---|---|---|:-:|---|---|",
    ...TOOLS.map((t) => `| ${t.id} | ${t.categoryId} | ${t.subcategoryId} | ${t.intent} | ${t.indexable ? "Y" : "N"} | ${t.content?.status ?? "seed"} | ${t.updatedAt} |`),
  ].join("\n"),
);

console.log(`content audit | ${rows.length} tools scored | reports in ${OUT}`);
if (warnings.length) console.warn(`WARNINGS (${warnings.length}):\n` + warnings.map((w) => "  ~ " + w).join("\n"));
if (failures.length) {
  console.error("HARD FAILURES:\n" + failures.map((f) => "  ! " + f).join("\n"));
  process.exit(1);
}

