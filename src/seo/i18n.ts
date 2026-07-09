/**
 * Wave S11 | International SEO & hreflang policy.
 *
 * DocTools is English-only today but ships localized landing pages via
 * the registry as content is translated. To avoid duplicate-content
 * penalties and to help Google surface the right locale per user, every
 * localized URL MUST advertise its siblings with `<link rel="alternate"
 * hreflang="...">` and one canonical `x-default`.
 *
 * Rules:
 *   - `x-default` always points to the English (SITE_ORIGIN) URL.
 *   - Locales are declared here, not scattered across pages.
 *   - Only ship a locale entry once the target URL actually exists and
 *     serves fully-translated content (partial translations rank worse
 *     than none at all).
 */

import { SITE_ORIGIN } from "@/lib/seoConfig";

/** BCP-47 locale tags supported by the site. Extend as translations ship. */
export const SUPPORTED_LOCALES = ["en", "en-GB", "en-IN"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

/** Default locale used for the un-prefixed root URL. */
export const DEFAULT_LOCALE: Locale = "en";

export interface HreflangEntry {
  hreflang: Locale | "x-default";
  href: string;
}

/**
 * Build the hreflang alternates for a canonical pathname. Only locales
 * present in `available` are emitted; the returned list always includes
 * an `x-default` pointing at the English URL.
 */
export function buildHreflangs(
  path: string,
  available: Locale[] = [DEFAULT_LOCALE]
): HreflangEntry[] {
  const clean = path.startsWith("/") ? path : `/${path}`;
  const entries: HreflangEntry[] = [];
  for (const loc of available) {
    const prefix = loc === DEFAULT_LOCALE ? "" : `/${loc.toLowerCase()}`;
    entries.push({ hreflang: loc, href: `${SITE_ORIGIN}${prefix}${clean}` });
  }
  entries.push({ hreflang: "x-default", href: `${SITE_ORIGIN}${clean}` });
  return entries;
}

/**
 * Derive locale from a pathname prefix. Returns `DEFAULT_LOCALE` when no
 * locale prefix is present. Used by the router and by canonical builders
 * so a URL like `/en-gb/tools/merge-pdf` self-identifies.
 */
export function localeFromPath(path: string): { locale: Locale; rest: string } {
  const match = path.match(/^\/([a-z]{2}(?:-[a-z]{2})?)(\/.*)?$/i);
  if (!match) return { locale: DEFAULT_LOCALE, rest: path };
  const candidate = match[1].toLowerCase();
  const hit = SUPPORTED_LOCALES.find((l) => l.toLowerCase() === candidate);
  if (!hit) return { locale: DEFAULT_LOCALE, rest: path };
  return { locale: hit, rest: match[2] ?? "/" };
}
