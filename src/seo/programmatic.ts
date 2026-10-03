/**
 * Wave S8 | Programmatic content generation.
 *
 * DocTools has 350+ tools today and thousands tomorrow. Hand-authoring
 * every intersection (converter pairs, "vs" comparisons, "for {audience}")
 * doesn't scale. This module derives them from the registry so every new
 * tool/entity/workflow instantly grows the sitemap.
 *
 * Three generators today:
 *   - `converterPairs()`   : every {input}-to-{output} pair backed by a real
 *                            converter tool. Feeds /convert/{from}-to-{to}.
 *   - `audienceHubs()`     : /for/{audience} hubs from workflow.audience tags.
 *   - `glossaryEntries()`  : /glossary/{entity} pages, one per registered
 *                            entity, with cross-links to every tool that
 *                            references that entity.
 *
 * Each generator returns pure data (no JSX) so sitemap, hub pages, and
 * link-graph audits can share it.
 */
import { CATEGORIES, TOOLS, WORKFLOWS, ENTITIES, type Tool } from "./registry";
import { url } from "./urls";

export interface ConverterPair {
  from: string;
  to: string;
  slug: string;
  tool: Tool;
  href: string;
  title: string;
  description: string;
}

/** Every convert-intent tool paired with its declared input/output formats. */
export function converterPairs(): ConverterPair[] {
  const out: ConverterPair[] = [];
  for (const t of TOOLS) {
    if (t.intent !== "convert" || !t.indexable) continue;
    const cat = CATEGORIES.find((c) => c.id === t.categoryId);
    if (!cat) continue;
    for (const from of t.inputFormats) {
      for (const to of t.outputFormats) {
        if (from === to) continue;
        const slug = `${from}-to-${to}`;
        out.push({
          from,
          to,
          slug,
          tool: t,
          href: url.tool(cat, t),
          title: `Convert ${from.toUpperCase()} to ${to.toUpperCase()} online`,
          description: `Convert ${from.toUpperCase()} files to ${to.toUpperCase()} in your browser. Private, fast, and free.`,
        });
      }
    }
  }
  return out;
}

export interface AudienceHub {
  slug: string;
  name: string;
  workflowIds: string[];
  href: string;
}

/** Distinct audiences drawn from workflow.audience tags. */
export function audienceHubs(): AudienceHub[] {
  const map = new Map<string, AudienceHub>();
  for (const w of WORKFLOWS) {
    if (!w.indexable) continue;
    for (const a of w.audience) {
      const slug = a.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      if (!map.has(slug)) {
        map.set(slug, { slug, name: a, workflowIds: [], href: `/for/${slug}` });
      }
      map.get(slug)!.workflowIds.push(w.id);
    }
  }
  return [...map.values()];
}

export interface GlossaryEntry {
  id: string;
  name: string;
  definition: string;
  href: string;
  toolIds: string[];
  sameAs: string[];
}

/** One glossary page per entity, back-linked from every tool that uses it. */
export function glossaryEntries(): GlossaryEntry[] {
  return Object.values(ENTITIES).map((e) => ({
    id: e.id,
    name: e.name,
    definition: e.definition,
    href: `/glossary/${e.id}`,
    sameAs: e.sameAs ?? [],
    toolIds: TOOLS.filter((t) => t.entityIds.includes(e.id) && t.indexable).map((t) => t.id),
  }));
}
