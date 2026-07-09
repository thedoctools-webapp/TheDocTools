/**
 * Wave S2 | 301 redirect map.
 *
 * Because SPA hosting cannot emit true 301s at the edge, we redirect via
 * `<Navigate replace />` on the client and emit `<link rel="canonical">`
 * pointing at the target so crawlers still consolidate signals correctly.
 *
 * Add here whenever a slug moves. Never rename a slug in place.
 */
export interface RedirectRule {
  /** Source path (exact match; case-insensitive). */
  from: string;
  /** Canonical target path. */
  to: string;
  /** Free-form reason for audit trail. */
  reason: string;
}

export const LEGACY_REDIRECTS: RedirectRule[] = [
  // Pre-registry marketing paths
  { from: "/all-tools", to: "/tools", reason: "consolidated hub" },
  { from: "/categories", to: "/tools", reason: "hub renamed" },
  { from: "/workflow", to: "/workflows", reason: "plural canonical" },
  { from: "/help-center", to: "/help", reason: "shorter path" },
];

const MAP: Record<string, RedirectRule> = Object.fromEntries(
  LEGACY_REDIRECTS.map((r) => [r.from.toLowerCase(), r]),
);

export function findRedirect(path: string): RedirectRule | undefined {
  return MAP[path.toLowerCase()];
}
