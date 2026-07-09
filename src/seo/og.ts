/**
 * Wave S6 | Open Graph image URL convention.
 *
 * Convention: static PNGs live under `/public/og/{kind}/{slug}.png` and are
 * served at `${SITE_ORIGIN}/og/{kind}/{slug}.png`. This keeps social previews
 * fully cacheable at the edge and free of runtime rendering.
 *
 * When a specific OG asset does not exist yet, callers fall back to the
 * shared default `/og-default.png`. Lovable hosting also injects a synthetic
 * screenshot when `og:image` is omitted, so the fallback is safe.
 *
 * Do NOT bake absolute URLs at build time when they can be derived from
 * SITE_ORIGIN here; that keeps custom-domain moves lossless.
 */
import { SITE_ORIGIN } from "./urls";

export const OG_DEFAULT = `${SITE_ORIGIN}/og-default.png`;

export type OgKind = "tool" | "category" | "subcategory" | "workflow" | "converter";

/**
 * Deterministic OG image URL. Callers may set `exists=false` (default) so
 * the helper returns the default asset until we ship per-page OG PNGs, and
 * flip individual kinds/slugs to `true` as assets land in /public/og/.
 */
export function ogImage(kind: OgKind, slug: string, exists = false): string {
  return exists ? `${SITE_ORIGIN}/og/${kind}/${slug}.png` : OG_DEFAULT;
}
