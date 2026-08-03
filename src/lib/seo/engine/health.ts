/**
 * SEO health engine | scoring + actionable recommendations.
 *
 * Pure functions so the same rules run in the browser (admin preview), in
 * the audit edge function, and in CI.
 */
import { lengthAdvice, DESC_MIN, TITLE_MIN } from "./templates";
import { findCanonicalConflicts } from "./canonical";
import { findRobotsConflicts, type RobotsRule } from "./robots";
import { validateGraph } from "./schema";
import { findOrphans } from "./links";
import type { SeoDocumentRow, SeoIssue } from "./types";

export interface HealthInput {
  documents: SeoDocumentRow[];
  redirects?: { source_path: string; target_path: string; is_active: boolean }[];
  canonicalAliases?: Record<string, string>;
  robotsRules?: RobotsRule[];
  internalLinks?: { from_path: string; to_path: string }[];
  chunkCountByDocument?: Record<string, number>;
}

export interface HealthReport {
  score: number;
  pagesScanned: number;
  issues: SeoIssue[];
  counts: Record<string, number>;
}

const WEIGHT: Record<SeoIssue["severity"], number> = { info: 0.25, warning: 1, error: 3, critical: 6 };

/** Redirect chain / loop detection over the active redirect table. */
export function findRedirectProblems(
  redirects: { source_path: string; target_path: string; is_active: boolean }[],
): SeoIssue[] {
  const issues: SeoIssue[] = [];
  const map = new Map(redirects.filter((r) => r.is_active).map((r) => [r.source_path, r.target_path]));
  for (const [source] of map) {
    const seen = new Set<string>([source]);
    let cursor = map.get(source)!;
    let hops = 1;
    while (map.has(cursor) && hops < 10) {
      if (seen.has(cursor)) {
        issues.push({
          code: "redirect.loop",
          severity: "critical",
          message: `Redirect loop starting at ${source}`,
          path: source,
          recommendation: "Point the first hop straight at the final destination.",
        });
        break;
      }
      seen.add(cursor);
      cursor = map.get(cursor)!;
      hops += 1;
    }
    if (hops > 1 && !issues.some((i) => i.path === source)) {
      issues.push({
        code: "redirect.chain",
        severity: "warning",
        message: `Redirect chain of ${hops} hops from ${source}`,
        path: source,
        recommendation: "Collapse the chain into a single 301.",
      });
    }
  }
  return issues;
}

export function evaluateHealth(input: HealthInput): HealthReport {
  const issues: SeoIssue[] = [];
  const docs = input.documents;
  const titleSeen = new Map<string, string[]>();
  const descSeen = new Map<string, string[]>();

  for (const d of docs) {
    const title = d.title ?? "";
    const description = d.description ?? "";

    if (!title) {
      issues.push({ code: "meta.missing_title", severity: "error", message: "Missing title", path: d.path, recommendation: "Set a title or bind the page to a template." });
    } else if (title.length < TITLE_MIN) {
      issues.push({ code: "meta.short_title", severity: "warning", message: `Title is ${title.length} chars`, path: d.path });
    }
    if (!description) {
      issues.push({ code: "meta.missing_description", severity: "error", message: "Missing meta description", path: d.path });
    } else if (description.length < DESC_MIN) {
      issues.push({ code: "meta.short_description", severity: "warning", message: `Description is ${description.length} chars`, path: d.path });
    }
    for (const note of lengthAdvice(title, description)) {
      if (note.includes("Em-dash"))
        issues.push({ code: "meta.em_dash", severity: "warning", message: note, path: d.path, recommendation: "Use a pipe or hyphen." });
    }
    if (!d.canonical_path) {
      issues.push({ code: "canonical.missing", severity: "warning", message: "No canonical recorded", path: d.path, recommendation: "Let the canonical engine derive one." });
    }
    if (!d.jsonld) {
      issues.push({ code: "schema.missing", severity: "warning", message: "No structured data", path: d.path });
    } else {
      const doc = Array.isArray(d.jsonld) ? { "@graph": d.jsonld } : d.jsonld;
      for (const issue of validateGraph(doc as Record<string, unknown>)) issues.push({ ...issue, path: d.path });
    }
    if (d.indexable === false) {
      issues.push({ code: "index.noindex", severity: "info", message: "Page is noindexed", path: d.path });
    }
    const chunks = input.chunkCountByDocument?.[d.id];
    if (chunks !== undefined && chunks === 0) {
      issues.push({ code: "content.thin", severity: "warning", message: "No semantic content chunks indexed", path: d.path, recommendation: "Add a definition, direct answer, and steps block." });
    }
    if (title) titleSeen.set(title, [...(titleSeen.get(title) ?? []), d.path]);
    if (description) descSeen.set(description, [...(descSeen.get(description) ?? []), d.path]);
  }

  for (const [title, paths] of titleSeen) {
    if (paths.length > 1)
      issues.push({ code: "meta.duplicate_title", severity: "error", message: `Duplicate title on ${paths.length} pages`, details: { title, paths } });
  }
  for (const [description, paths] of descSeen) {
    if (paths.length > 1)
      issues.push({ code: "meta.duplicate_description", severity: "warning", message: `Duplicate description on ${paths.length} pages`, details: { description, paths } });
  }

  if (input.redirects?.length) issues.push(...findRedirectProblems(input.redirects));

  if (input.canonicalAliases) {
    for (const c of findCanonicalConflicts(input.canonicalAliases, (input.redirects ?? []).map((r) => r.source_path))) {
      issues.push({ code: "canonical.conflict", severity: "error", message: c.reason, path: c.path });
    }
  }
  if (input.robotsRules?.length) {
    for (const conflict of findRobotsConflicts(input.robotsRules)) {
      issues.push({ code: "robots.conflict", severity: "error", message: conflict });
    }
  }
  if (input.internalLinks) {
    const indexablePaths = docs.filter((d) => d.indexable).map((d) => d.path);
    for (const orphan of findOrphans(indexablePaths, input.internalLinks)) {
      issues.push({ code: "links.orphan", severity: "warning", message: "Orphan page: no inbound internal link", path: orphan, recommendation: "Link it from a hub or a related page." });
    }
  }

  const penalty = issues.reduce((sum, i) => sum + WEIGHT[i.severity], 0);
  const denominator = Math.max(1, docs.length) * 4;
  const score = Math.max(0, Math.min(100, Math.round(100 - (penalty / denominator) * 100)));

  const counts: Record<string, number> = {};
  for (const i of issues) counts[i.code] = (counts[i.code] ?? 0) + 1;

  return { score, pagesScanned: docs.length, issues, counts };
}

/** Top recommendations, highest impact first. */
export function recommendations(report: HealthReport, limit = 10): string[] {
  const byCode = new Map<string, { count: number; sample: SeoIssue }>();
  for (const i of report.issues) {
    const hit = byCode.get(i.code);
    byCode.set(i.code, { count: (hit?.count ?? 0) + 1, sample: hit?.sample ?? i });
  }
  return Array.from(byCode.entries())
    .sort((a, b) => WEIGHT[b[1].sample.severity] * b[1].count - WEIGHT[a[1].sample.severity] * a[1].count)
    .slice(0, limit)
    .map(([code, { count, sample }]) => `${code} (${count}): ${sample.recommendation ?? sample.message}`);
}
