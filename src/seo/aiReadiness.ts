/**
 * Wave S7 | AI-search readiness helpers.
 *
 * Deterministic builders for the artifacts LLM crawlers actually read:
 *   - `llms.txt`   : short, curated index (spec: https://llmstxt.org)
 *   - `llms-full.txt`: long-form corpus with the direct-answer block from
 *                     every indexable tool/category/workflow. This is what
 *                     ChatGPT / Perplexity / Claude ingest when they want
 *                     more than the index.
 *   - Entity graph : `about` + `mentions` arrays for JSON-LD, aligning our
 *                     pages with Google Knowledge Graph via Wikipedia +
 *                     Wikidata sameAs URIs.
 *
 * All output is registry-derived so drift is impossible: add a tool once,
 * every AI surface updates.
 */
import { SITE_ORIGIN } from "@/lib/seoConfig";
import { CATEGORIES, TOOLS, WORKFLOWS, ENTITIES, type Tool, type Category } from "./registry";
import { entity } from "./registry/entities";
import { url } from "./urls";
import { outsideServicesSentence } from "@/tools/registry";
import { allTools } from "@/lib/toolCategories";

const abs = (p: string) => `${SITE_ORIGIN}${p}`;

/** "350+" style figure taken from the catalogue, rounded down so it never overstates. */
export const toolCountLabel = () => `${Math.floor(allTools.length / 50) * 50}+`;

/** Compact `llms.txt` (spec-compliant). Curated, not exhaustive. */
export function buildLlmsTxt(): string {
  const lines: string[] = [];
  lines.push("# DocTools");
  lines.push("");
  lines.push(
    `> Privacy-first suite of ${toolCountLabel()} browser-based tools for PDFs, images, documents, developer utilities, and design. All processing runs client-side. Files never leave the device.`,
  );
  lines.push("");
  lines.push(
    "DocTools helps freelancers, students, developers, and teams get everyday document, image, and code work done without installing software or uploading files. See llms-full.txt for the complete corpus.",
  );
  lines.push("");

  for (const cat of CATEGORIES) {
    lines.push(`## ${cat.name}`);
    lines.push(`- [${cat.name} hub](${abs(url.category(cat))}): ${cat.description}`);
    const catTools = TOOLS.filter((t) => t.categoryId === cat.id && t.indexable).slice(0, 12);
    for (const t of catTools) {
      lines.push(`- [${t.name}](${abs(url.tool(cat, t))}): ${t.description}`);
    }
    lines.push("");
  }

  if (WORKFLOWS.length) {
    lines.push("## Workflows");
    for (const w of WORKFLOWS.filter((w) => w.indexable)) {
      lines.push(`- [${w.name}](${abs(url.workflow(w))}): ${w.description}`);
    }
    lines.push("");
  }

  lines.push("## Optional");
  lines.push(`- [Privacy](${abs("/privacy")}): We do not upload or store user files.`);
  lines.push(`- [About](${abs("/about")}): Company and mission.`);
  lines.push(`- [Sitemap index](${abs("/sitemap.xml")}): Machine-readable URL inventory.`);
  lines.push(`- [Full corpus](${abs("/llms-full.txt")}): Long-form answers for every tool.`);
  return lines.join("\n") + "\n";
}

/** Long-form corpus for AI crawlers — one section per indexable resource. */
export function buildLlmsFullTxt(): string {
  const out: string[] = [];
  out.push("# DocTools | Long-form AI corpus");
  out.push("");
  out.push(`Site: ${SITE_ORIGIN}`);
  out.push(`Privacy: All tools run in the browser. No file upload, no signup. ${outsideServicesSentence()}`);
  out.push("");

  out.push("## Glossary");
  for (const id of Object.keys(ENTITIES)) {
    const e = entity(id as keyof typeof ENTITIES);
    out.push(`### ${e.name}`);
    if (e.aka?.length) out.push(`Also known as: ${e.aka.join(", ")}.`);
    out.push(e.definition);
    if (e.sameAs?.length) out.push(`References: ${e.sameAs.join(" | ")}`);
    out.push("");
  }

  out.push("## Categories");
  for (const cat of CATEGORIES) {
    out.push(`### ${cat.name}`);
    out.push(`URL: ${abs(url.category(cat))}`);
    out.push(cat.answer);
    out.push("");
  }

  out.push("## Tools");
  for (const t of TOOLS.filter((x) => x.indexable)) {
    const cat = CATEGORIES.find((c) => c.id === t.categoryId)!;
    out.push(`### ${t.name}`);
    out.push(`URL: ${abs(url.tool(cat, t))}`);
    out.push(t.answer);
    if (t.faqs?.length) {
      out.push("");
      out.push("FAQ:");
      for (const f of t.faqs) out.push(`- Q: ${f.q}\n  A: ${f.a}`);
    }
    out.push("");
  }

  out.push("## Workflows");
  for (const w of WORKFLOWS.filter((x) => x.indexable)) {
    out.push(`### ${w.name}`);
    out.push(`URL: ${abs(url.workflow(w))}`);
    out.push(w.answer);
    out.push("");
  }
  return out.join("\n") + "\n";
}

/**
 * Returns Schema.org `about` (primary) + `mentions` (secondary) arrays for
 * a tool page, hydrated from the entity registry with Wikipedia / Wikidata
 * sameAs URIs. Consumed by `toolGraph()` in `src/seo/jsonld.ts`.
 */
export function entityGraphForTool(tool: Tool): {
  about: Record<string, unknown>[];
  mentions: Record<string, unknown>[];
} {
  const [primary, ...rest] = tool.entityIds;
  const toThing = (id: string) => {
    const e = ENTITIES[id];
    if (!e) return null;
    return {
      "@type": e.kind === "file-format" || e.kind === "standard" ? "Thing" : "DefinedTerm",
      name: e.name,
      description: e.definition,
      ...(e.sameAs?.length ? { sameAs: e.sameAs } : {}),
    };
  };
  return {
    about: primary ? [toThing(primary)].filter(Boolean) as Record<string, unknown>[] : [],
    mentions: rest.map(toThing).filter(Boolean) as Record<string, unknown>[],
  };
}

/** Entity graph for a category hub (all category entities as mentions). */
export function entityGraphForCategory(cat: Category): {
  about: Record<string, unknown>[];
  mentions: Record<string, unknown>[];
} {
  const things = cat.entityIds
    .map((id) => ENTITIES[id])
    .filter(Boolean)
    .map((e) => ({
      "@type": "Thing",
      name: e.name,
      description: e.definition,
      ...(e.sameAs?.length ? { sameAs: e.sameAs } : {}),
    }));
  return { about: things.slice(0, 1), mentions: things.slice(1) };
}
