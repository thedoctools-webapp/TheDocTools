/**
 * Wave S5 | Link-graph engine.
 *
 * Deterministic, registry-driven algorithm that decides which tools and hubs
 * link to which. Same rules run at build time (audit) and at render time
 * (RelatedTools, ContextualLinks). Fixes the drift you get when related
 * blocks are hand-authored per page.
 *
 * Ranking (higher score wins):
 *   +100  explicit `relatedIds` entry on the source tool
 *   + 40  same subcategory
 *   + 20  same category, different subcategory
 *   + 15  shares an input or output format with source
 *   +  6  per shared entityId
 *   +  8  co-participates in a workflow
 *   -100  source itself (never link to self)
 *
 * Callers pass a limit; the engine returns a stable, deduped list.
 */
import { CATEGORIES, TOOLS, TOOL_MAP, WORKFLOWS, type Tool, type Workflow } from "./registry";
import { url } from "./urls";

export interface LinkTarget {
  href: string;
  label: string;
  reason: string;
  score: number;
}

const categoryFor = (tool: Tool) => CATEGORIES.find((c) => c.id === tool.categoryId);

function toolHref(tool: Tool): string {
  const cat = categoryFor(tool);
  return cat ? url.tool(cat, tool) : url.toolFlat(tool);
}

/** Returns up to `limit` tools most contextually related to `sourceId`. */
export function relatedTools(sourceId: string, limit = 6): LinkTarget[] {
  const src = TOOL_MAP[sourceId];
  if (!src) return [];
  const scored = new Map<string, { tool: Tool; score: number; reason: string }>();

  const bump = (tool: Tool, delta: number, reason: string) => {
    if (tool.id === src.id) return;
    if (!tool.indexable) return;
    const prev = scored.get(tool.id);
    if (!prev || delta > prev.score) {
      scored.set(tool.id, { tool, score: (prev?.score ?? 0) + delta, reason: prev ? prev.reason : reason });
    } else {
      prev.score += delta;
    }
  };

  for (const id of src.relatedIds) {
    const t = TOOL_MAP[id];
    if (t) bump(t, 100, "explicit sibling");
  }

  for (const t of TOOLS) {
    if (t.id === src.id) continue;
    if (t.categoryId === src.categoryId && t.subcategoryId === src.subcategoryId) {
      bump(t, 40, "same subcategory");
    } else if (t.categoryId === src.categoryId) {
      bump(t, 20, "same category");
    }
    const sharedFormats = t.inputFormats.filter((f) => src.outputFormats.includes(f)).length
      + t.outputFormats.filter((f) => src.inputFormats.includes(f)).length;
    if (sharedFormats) bump(t, 15 * sharedFormats, "format bridge");
    const sharedEntities = t.entityIds.filter((e) => src.entityIds.includes(e)).length;
    if (sharedEntities) bump(t, 6 * sharedEntities, "shared entity");
  }

  for (const wf of WORKFLOWS) {
    if (!wf.steps.some((s) => s.toolId === src.id)) continue;
    for (const s of wf.steps) {
      const t = TOOL_MAP[s.toolId];
      if (t) bump(t, 8, `workflow: ${wf.name}`);
    }
  }

  return [...scored.values()]
    .sort((a, b) => b.score - a.score || a.tool.name.localeCompare(b.tool.name))
    .slice(0, limit)
    .map(({ tool, score, reason }) => ({ href: toolHref(tool), label: tool.name, reason, score }));
}

/** Workflows the tool participates in (used to render "part of" cards). */
export function workflowsForTool(sourceId: string): Workflow[] {
  return WORKFLOWS.filter((w) => w.steps.some((s) => s.toolId === sourceId) && w.indexable);
}

/** Next tool in each workflow after `sourceId`. Powers `NextInWorkflow`. */
export function nextStepsAfter(sourceId: string): Array<{ workflow: Workflow; next: Tool }> {
  const out: Array<{ workflow: Workflow; next: Tool }> = [];
  for (const w of WORKFLOWS) {
    const idx = w.steps.findIndex((s) => s.toolId === sourceId);
    if (idx < 0 || idx === w.steps.length - 1) continue;
    const next = TOOL_MAP[w.steps[idx + 1].toolId];
    if (next && next.indexable) out.push({ workflow: w, next });
  }
  return out;
}

/** Categories other than `sourceId`, ranked by shared entity overlap. */
export function adjacentCategories(sourceCategoryId: string, limit = 4): LinkTarget[] {
  const src = CATEGORIES.find((c) => c.id === sourceCategoryId);
  if (!src) return [];
  const srcEntities = new Set(src.entityIds);
  return CATEGORIES
    .filter((c) => c.id !== src.id)
    .map((c) => ({
      href: url.category(c),
      label: c.name,
      reason: "adjacent hub",
      score: c.entityIds.filter((e) => srcEntities.has(e)).length,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/**
 * Orphan detection for CI. A tool is an orphan when nothing else in the
 * registry links back to it (empty inbound relatedIds AND no workflow AND no
 * format bridge). Surfaces silently under-linked pages.
 */
export function orphanTools(): string[] {
  const inbound = new Map<string, number>();
  for (const t of TOOLS) {
    inbound.set(t.id, 0);
  }
  for (const t of TOOLS) {
    for (const r of t.relatedIds) inbound.set(r, (inbound.get(r) ?? 0) + 1);
  }
  for (const w of WORKFLOWS) {
    for (const s of w.steps) inbound.set(s.toolId, (inbound.get(s.toolId) ?? 0) + 1);
  }
  return [...inbound.entries()].filter(([, n]) => n === 0).map(([id]) => id);
}
