/**
 * Robots engine | meta robots, X-Robots-Tag, and robots.txt composition.
 * Environment-aware: any non-production host is force-noindexed so a
 * preview or staging deployment can never leak into a search index.
 */
import type { RobotsDirectives } from "./types";

export type Environment = "production" | "preview" | "staging" | "development";

export const PRODUCTION_HOSTS = ["thedoctools.lovable.app", "www.thedoctools.com", "thedoctools.com"];

export function detectEnvironment(host?: string): Environment {
  const h = (host ?? (typeof window !== "undefined" ? window.location.hostname : "")).toLowerCase();
  if (!h) return "development";
  if (PRODUCTION_HOSTS.includes(h)) return "production";
  if (h === "localhost" || h === "127.0.0.1" || h.endsWith(".local")) return "development";
  if (h.includes("id-preview--") || h.endsWith(".lovableproject.com")) return "preview";
  if (h.startsWith("staging.")) return "staging";
  return "preview";
}

/** Serialize directives into a robots value string. */
export function serializeRobots(d: RobotsDirectives): string {
  const parts: string[] = [d.index === false ? "noindex" : "index", d.follow === false ? "nofollow" : "follow"];
  if (d.noarchive) parts.push("noarchive");
  if (d.nosnippet) parts.push("nosnippet");
  if (typeof d.maxSnippet === "number") parts.push(`max-snippet:${d.maxSnippet}`);
  if (d.maxImagePreview) parts.push(`max-image-preview:${d.maxImagePreview}`);
  if (typeof d.maxVideoPreview === "number") parts.push(`max-video-preview:${d.maxVideoPreview}`);
  return parts.join(", ");
}

export function parseRobots(value: string | null | undefined): RobotsDirectives {
  const v = (value ?? "").toLowerCase();
  const d: RobotsDirectives = { index: !v.includes("noindex"), follow: !v.includes("nofollow") };
  if (v.includes("noarchive")) d.noarchive = true;
  if (v.includes("nosnippet")) d.nosnippet = true;
  const snip = v.match(/max-snippet:(-?\d+)/);
  if (snip) d.maxSnippet = Number(snip[1]);
  const img = v.match(/max-image-preview:(none|standard|large)/);
  if (img) d.maxImagePreview = img[1] as RobotsDirectives["maxImagePreview"];
  const vid = v.match(/max-video-preview:(-?\d+)/);
  if (vid) d.maxVideoPreview = Number(vid[1]);
  return d;
}

/** Final directives for a page. Non-production always wins toward noindex. */
export function effectiveRobots(input: {
  robots?: string | null;
  extras?: Partial<RobotsDirectives>;
  indexable?: boolean;
  environment?: Environment;
}): { value: string; directives: RobotsDirectives; environment: Environment } {
  const environment = input.environment ?? detectEnvironment();
  const base = parseRobots(input.robots ?? "index,follow");
  const merged: RobotsDirectives = {
    maxImagePreview: "large",
    maxSnippet: -1,
    maxVideoPreview: -1,
    ...base,
    ...input.extras,
  };
  if (input.indexable === false) merged.index = false;
  if (environment !== "production") {
    merged.index = false;
    merged.follow = false;
  }
  return { value: serializeRobots(merged), directives: merged, environment };
}

export interface RobotsRule {
  user_agent: string;
  directive: "Allow" | "Disallow" | "Crawl-delay" | "Sitemap";
  value: string;
  sort_order: number;
}

/** Compose robots.txt from rules. Non-production returns a hard block. */
export function buildRobotsTxt(rules: RobotsRule[], environment: Environment): string {
  if (environment !== "production") {
    return ["# Non-production environment. Indexing disabled by the SEO engine.", "User-agent: *", "Disallow: /", ""].join("\n");
  }
  const byAgent = new Map<string, RobotsRule[]>();
  const sitemaps: string[] = [];
  for (const r of [...rules].sort((a, b) => a.sort_order - b.sort_order)) {
    if (r.directive === "Sitemap") {
      sitemaps.push(r.value);
      continue;
    }
    const list = byAgent.get(r.user_agent) ?? [];
    list.push(r);
    byAgent.set(r.user_agent, list);
  }
  const blocks: string[] = [];
  for (const [agent, list] of byAgent) {
    blocks.push([`User-agent: ${agent}`, ...list.map((r) => `${r.directive}: ${r.value}`)].join("\n"));
  }
  for (const s of Array.from(new Set(sitemaps))) blocks.push(`Sitemap: ${s}`);
  return blocks.join("\n\n") + "\n";
}

/** Conflict detection: a path both allowed and disallowed for one agent. */
export function findRobotsConflicts(rules: RobotsRule[]): string[] {
  const seen = new Map<string, Set<string>>();
  const conflicts: string[] = [];
  for (const r of rules) {
    if (r.directive !== "Allow" && r.directive !== "Disallow") continue;
    const key = `${r.user_agent}::${r.value}`;
    const set = seen.get(key) ?? new Set<string>();
    set.add(r.directive);
    seen.set(key, set);
    if (set.size > 1) conflicts.push(`${r.user_agent} has both Allow and Disallow for ${r.value}`);
  }
  return conflicts;
}
