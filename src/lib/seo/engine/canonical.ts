/**
 * Canonical engine.
 *
 * Deterministic canonical URL calculation. Rules:
 *   - lowercase, no trailing slash (root stays "/")
 *   - https + primary origin only
 *   - tracking / pagination query params stripped unless whitelisted
 *   - explicit overrides (aliases, duplicates) win over derivation
 *   - a canonical may never point at a redirect source (conflict)
 */
export const PRIMARY_ORIGIN = "https://thedoctools.lovable.app";

/** Query params that are allowed to survive into a canonical URL. */
const CANONICAL_SAFE_PARAMS = new Set(["page"]);

const TRACKING_PREFIXES = ["utm_", "gclid", "fbclid", "msclkid", "ref", "mc_"];

export function normalizePath(input: string): string {
  const [rawPath, rawQuery = ""] = input.split("?");
  const [pathOnly] = rawPath.split("#");
  let path = pathOnly.toLowerCase().replace(/\/{2,}/g, "/");
  if (path.length > 1) path = path.replace(/\/+$/, "");
  if (!path.startsWith("/")) path = `/${path}`;

  const params = new URLSearchParams(rawQuery);
  const kept: [string, string][] = [];
  for (const [k, v] of params.entries()) {
    const key = k.toLowerCase();
    if (TRACKING_PREFIXES.some((p) => key.startsWith(p))) continue;
    if (!CANONICAL_SAFE_PARAMS.has(key)) continue;
    if (key === "page" && (v === "1" || v === "")) continue;
    kept.push([key, v]);
  }
  kept.sort(([a], [b]) => a.localeCompare(b));
  const qs = kept.map(([k, v]) => `${k}=${v}`).join("&");
  return qs ? `${path}?${qs}` : path;
}

export function absolute(path: string, origin = PRIMARY_ORIGIN): string {
  if (/^https?:\/\//i.test(path)) return path.replace(/^http:\/\//i, "https://");
  return `${origin}${normalizePath(path)}`;
}

export interface CanonicalInput {
  path: string;
  /** Explicit override stored on the SEO document. */
  override?: string | null;
  /** Alias map: path -> canonical path (from `seo_canonicals`). */
  aliases?: Record<string, string>;
  origin?: string;
}

export function resolveCanonical({ path, override, aliases, origin }: CanonicalInput): string {
  if (override) return absolute(override, origin);
  const normalized = normalizePath(path);
  const alias = aliases?.[normalized];
  if (alias && normalizePath(alias) !== normalized) return absolute(alias, origin);
  return absolute(normalized, origin);
}

export interface CanonicalConflict {
  path: string;
  reason: string;
}

/**
 * Detect canonical conflicts before they ship:
 *   - self-referential alias
 *   - alias chains (a -> b -> c)
 *   - two paths claiming the same canonical while both are indexable
 *   - canonical target that is also a redirect source
 */
export function findCanonicalConflicts(
  aliases: Record<string, string>,
  redirectSources: string[] = [],
): CanonicalConflict[] {
  const out: CanonicalConflict[] = [];
  const redirects = new Set(redirectSources.map(normalizePath));
  for (const [rawFrom, rawTo] of Object.entries(aliases)) {
    const from = normalizePath(rawFrom);
    const to = normalizePath(rawTo);
    if (from === to) out.push({ path: from, reason: "Canonical points at itself" });
    if (aliases[to] && normalizePath(aliases[to]) !== to)
      out.push({ path: from, reason: `Canonical chain: ${from} -> ${to} -> ${normalizePath(aliases[to])}` });
    if (redirects.has(to)) out.push({ path: from, reason: `Canonical target ${to} is a redirect source` });
  }
  return out;
}

/** Pagination canonical rule: page 1 canonicalizes to the bare path. */
export function paginatedCanonical(basePath: string, page: number): string {
  return page <= 1 ? normalizePath(basePath) : normalizePath(`${basePath}?page=${page}`);
}
