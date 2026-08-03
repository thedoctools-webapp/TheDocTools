/**
 * Internal linking + breadcrumb engine, driven by the knowledge graph.
 *
 * Links are scored from shared entities, shared category, and explicit
 * graph relations. Anything below the relevance floor is dropped so the
 * site never ships spammy or unrelated links.
 */
import { normalizePath } from "./canonical";
import type { ContentType } from "./types";

export interface LinkCandidate {
  path: string;
  title: string;
  contentType: ContentType;
  categorySlug?: string;
  entityIds?: string[];
}

export interface LinkSuggestion {
  from_path: string;
  to_path: string;
  anchor: string;
  kind: "contextual" | "related" | "hub" | "pillar" | "breadcrumb";
  score: number;
  reasons: string[];
}

/** Relations that count as a real topical connection. */
export const GRAPH_RELATIONS = [
  "belongs_to",
  "supports",
  "discusses",
  "teaches",
  "answers",
  "alternative_to",
  "part_of",
] as const;
export type GraphRelation = (typeof GRAPH_RELATIONS)[number];

export interface GraphEdge {
  from: string;
  relation: GraphRelation;
  to: string;
  weight?: number;
}

export const RELEVANCE_FLOOR = 0.35;
export const MAX_LINKS_PER_PAGE = 8;

function jaccard(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0;
  const setB = new Set(b);
  const inter = a.filter((x) => setB.has(x)).length;
  const union = new Set([...a, ...b]).size;
  return union ? inter / union : 0;
}

/** Score and rank internal link candidates for one source page. */
export function suggestInternalLinks(
  source: LinkCandidate,
  candidates: LinkCandidate[],
  edges: GraphEdge[] = [],
  limit = MAX_LINKS_PER_PAGE,
): LinkSuggestion[] {
  const from = normalizePath(source.path);
  const sourceEntities = source.entityIds ?? [];
  const edgeIndex = new Map<string, GraphEdge[]>();
  for (const e of edges) {
    edgeIndex.set(e.from, [...(edgeIndex.get(e.from) ?? []), e]);
    edgeIndex.set(e.to, [...(edgeIndex.get(e.to) ?? []), e]);
  }

  const out: LinkSuggestion[] = [];
  for (const c of candidates) {
    const to = normalizePath(c.path);
    if (to === from) continue;
    const reasons: string[] = [];
    let score = 0;

    const overlap = jaccard(sourceEntities, c.entityIds ?? []);
    if (overlap > 0) {
      score += overlap * 0.6;
      reasons.push(`shares ${Math.round(overlap * 100)}% entity context`);
    }
    if (source.categorySlug && source.categorySlug === c.categorySlug) {
      score += 0.25;
      reasons.push("same category");
    }
    const related = (edgeIndex.get(source.entityIds?.[0] ?? "") ?? []).filter(
      (e) => (c.entityIds ?? []).includes(e.to) || (c.entityIds ?? []).includes(e.from),
    );
    if (related.length) {
      score += Math.min(0.3, related.reduce((s, e) => s + (e.weight ?? 1) * 0.15, 0));
      reasons.push(`graph relation: ${related.map((e) => e.relation).join(", ")}`);
    }
    if (c.contentType === "doc" || c.contentType === "tutorial") {
      score += 0.05;
      reasons.push("supporting content");
    }
    if (score < RELEVANCE_FLOOR) continue;

    out.push({
      from_path: from,
      to_path: to,
      anchor: c.title,
      kind: c.contentType === "category" ? "hub" : "related",
      score: Number(Math.min(1, score).toFixed(3)),
      reasons,
    });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Orphan detection: indexable pages with no inbound internal link. */
export function findOrphans(paths: string[], links: { from_path: string; to_path: string }[]): string[] {
  const inbound = new Set(links.map((l) => normalizePath(l.to_path)));
  return paths.map(normalizePath).filter((p) => p !== "/" && !inbound.has(p));
}

// ---------------------------------------------------------------- breadcrumbs

export interface BreadcrumbNode {
  name: string;
  path: string;
}

/** Derive a breadcrumb trail from a hierarchy path plus friendly labels. */
export function buildBreadcrumbs(path: string, labels: Record<string, string> = {}): BreadcrumbNode[] {
  const normalized = normalizePath(path);
  const trail: BreadcrumbNode[] = [{ name: "Home", path: "/" }];
  if (normalized === "/") return trail;
  const segments = normalized.split("?")[0].split("/").filter(Boolean);
  let acc = "";
  for (const seg of segments) {
    acc += `/${seg}`;
    trail.push({ name: labels[acc] ?? labels[seg] ?? titleize(seg), path: acc });
  }
  return trail;
}

function titleize(slug: string): string {
  return slug
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bPdf\b/g, "PDF")
    .replace(/\bApi\b/g, "API")
    .replace(/\bAi\b/g, "AI");
}
