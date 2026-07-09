/**
 * Wave S6 | Deterministic metadata templates.
 *
 * Single source of truth for every <title>, meta description, and keyword
 * bundle DocTools emits. Templates read straight from the registry so any
 * copy change ripples through the sitemap, JSON-LD, OG tags, and the audit
 * script with zero drift.
 *
 * Rules:
 *   - Titles: 50-60 chars, verb-first, brand suffix " | DocTools".
 *   - Descriptions: 140-160 chars, sentence case, ends with the privacy line.
 *   - No em-dashes (—); use pipes (|) or hyphens (-).
 *   - Never hand-write copy in a component; call a builder here.
 */
import type { Category, Subcategory } from "./registry/categories";
import type { Tool } from "./registry/tools";
import type { Workflow } from "./registry/workflows";

export const BRAND = "DocTools";
export const BRAND_SUFFIX = ` | ${BRAND}`;
export const PRIVACY_TAG = "Runs in your browser. No upload, no signup.";

/** Deterministic clamp so titles never blow past the 60-char SERP cap. */
export function clampTitle(raw: string, max = 60): string {
  const s = raw.trim().replace(/\s+/g, " ");
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const at = cut.lastIndexOf(" ");
  return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[|\-\s]+$/, "") + "…";
}

/** Deterministic clamp for meta descriptions (~160). */
export function clampDescription(raw: string, max = 160): string {
  const s = raw.trim().replace(/\s+/g, " ");
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const at = cut.lastIndexOf(" ");
  return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[|\-\s,.;:]+$/, "") + "…";
}

export interface PageMeta {
  title: string;
  description: string;
  keywords: string[];
}

export const toolMeta = (t: Tool): PageMeta => ({
  title: clampTitle(`${t.h1}${BRAND_SUFFIX}`),
  description: clampDescription(t.description),
  keywords: [t.primaryKeyword, ...t.secondaryKeywords].filter(Boolean),
});

export const categoryMeta = (c: Category): PageMeta => ({
  title: clampTitle(`${c.h1}${BRAND_SUFFIX}`),
  description: clampDescription(c.description),
  keywords: [c.name.toLowerCase(), ...c.entityIds],
});

export const subcategoryMeta = (c: Category, s: Subcategory): PageMeta => ({
  title: clampTitle(`${s.name} tools | ${c.name}${BRAND_SUFFIX}`),
  description: clampDescription(`${s.summary} ${PRIVACY_TAG}`),
  keywords: [s.name.toLowerCase(), c.name.toLowerCase(), ...s.entityIds],
});

export const workflowMeta = (w: Workflow): PageMeta => ({
  title: clampTitle(`${w.h1}${BRAND_SUFFIX}`),
  description: clampDescription(w.description),
  keywords: [w.name.toLowerCase(), "workflow", ...w.audience],
});

export const converterMeta = (from: string, to: string): PageMeta => ({
  title: clampTitle(`Convert ${from.toUpperCase()} to ${to.toUpperCase()} online${BRAND_SUFFIX}`),
  description: clampDescription(
    `Convert ${from.toUpperCase()} files to ${to.toUpperCase()} in your browser. ${PRIVACY_TAG}`,
  ),
  keywords: [`${from} to ${to}`, `convert ${from} to ${to}`, `${from} ${to} converter`],
});
