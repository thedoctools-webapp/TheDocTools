/**
 * Wave S6 | Metadata audit.
 *
 * Deterministic checks over every page metadata the registry can produce:
 *   - Title length in [30, 60].
 *   - Description length in [110, 160].
 *   - No em-dashes (—) in title or description (project rule).
 *   - Titles and descriptions are unique across indexable tools.
 *   - Tools declare at least one primary keyword.
 *
 * Errors fail CI; warnings surface but pass. Run: `tsx scripts/audit-metadata.ts`.
 */
import { CATEGORIES, TOOLS, WORKFLOWS, TOOL_MAP } from "../src/seo/registry";
import { categoryMeta, subcategoryMeta, toolMeta, workflowMeta } from "../src/seo/meta";

const errors: string[] = [];
const warnings: string[] = [];

const checkLen = (label: string, s: string, min: number, max: number) => {
  if (s.length > max) errors.push(`${label}: too long (${s.length}>${max}): "${s}"`);
  else if (s.length < min) warnings.push(`${label}: short (${s.length}<${min}): "${s}"`);
};

const checkNoEmDash = (label: string, s: string) => {
  if (s.includes("—")) errors.push(`${label}: em-dash forbidden: "${s}"`);
};

const seenTitles = new Map<string, string>();
const seenDesc = new Map<string, string>();

for (const t of TOOLS) {
  if (!t.indexable) continue;
  const m = toolMeta(t);
  checkLen(`tool ${t.id} title`, m.title, 30, 60);
  checkLen(`tool ${t.id} desc`, m.description, 110, 160);
  checkNoEmDash(`tool ${t.id} title`, m.title);
  checkNoEmDash(`tool ${t.id} desc`, m.description);
  if (!m.keywords.length) errors.push(`tool ${t.id}: no primaryKeyword`);
  const prevT = seenTitles.get(m.title);
  if (prevT) errors.push(`duplicate title across ${prevT} and ${t.id}: "${m.title}"`);
  else seenTitles.set(m.title, t.id);
  const prevD = seenDesc.get(m.description);
  if (prevD) warnings.push(`duplicate description across ${prevD} and ${t.id}`);
  else seenDesc.set(m.description, t.id);
}

for (const c of CATEGORIES) {
  const m = categoryMeta(c);
  checkLen(`category ${c.id} title`, m.title, 20, 60);
  checkLen(`category ${c.id} desc`, m.description, 110, 160);
  checkNoEmDash(`category ${c.id} title`, m.title);
  for (const s of c.subcategories) {
    const sm = subcategoryMeta(c, s);
    checkLen(`subcat ${c.id}/${s.id} title`, sm.title, 20, 60);
    checkLen(`subcat ${c.id}/${s.id} desc`, sm.description, 100, 160);
  }
}

for (const w of WORKFLOWS) {
  const m = workflowMeta(w);
  checkLen(`workflow ${w.id} title`, m.title, 25, 60);
  checkLen(`workflow ${w.id} desc`, m.description, 110, 160);
  for (const s of w.steps) {
    if (!TOOL_MAP[s.toolId]) warnings.push(`workflow ${w.id}: step "${s.toolId}" not yet in registry`);
  }
}

const line = (label: string, arr: string[], glyph: string) =>
  arr.length ? `\n${label}:\n` + arr.map((x) => ` ${glyph} ${x}`).join("\n") : "";

console.log(
  `[metadata audit] ${TOOLS.length} tools, ${CATEGORIES.length} categories, ${WORKFLOWS.length} workflows` +
    line("errors", errors, "!") +
    line("warnings", warnings, "~"),
);

if (errors.length) process.exit(1);
