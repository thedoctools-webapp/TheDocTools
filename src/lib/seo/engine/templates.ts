/**
 * Metadata engine | title + description + keyword generation.
 *
 * Templates are `{variable}` strings loaded from `seo_templates`. A local
 * fallback set keeps rendering deterministic when the network is cold, so
 * pages never ship empty metadata.
 */
import type { ContentType, SeoTemplate, SeoVariables } from "./types";

export const BRAND = "TheDocTools";
export const PRIVACY_LINE = "Runs in your browser. No upload, no signup.";

export const TITLE_MAX = 60;
export const TITLE_MIN = 30;
export const DESC_MAX = 160;
export const DESC_MIN = 110;

function t(
  content_type: string,
  title_template: string,
  description_template: string,
  changefreq: string,
  priority: number,
  og_type = "website",
): SeoTemplate {
  return {
    content_type,
    locale: "en",
    title_template,
    description_template,
    keywords_template: [],
    robots: "index,follow",
    og_type,
    changefreq,
    priority,
  };
}

/** Deterministic offline fallbacks. Mirror of the seeded DB rows. */
export const FALLBACK_TEMPLATES: Record<string, SeoTemplate> = {
  tool: t("tool", `{name} Online | Free {category} Tool | ${BRAND}`, `{name}: {summary} ${PRIVACY_LINE}`, "weekly", 0.8),
  category: t("category", `{name} Tools | ${BRAND}`, `Browse every {name} tool on ${BRAND}. ${PRIVACY_LINE}`, "weekly", 0.7),
  blog: t("blog", `{title} | ${BRAND}`, "{excerpt}", "monthly", 0.6, "article"),
  doc: t("doc", `{title} | ${BRAND} Documentation`, "{excerpt}", "monthly", 0.6, "article"),
  developer_doc: t("developer_doc", `{title} | ${BRAND} Developer Docs`, "{excerpt}", "monthly", 0.6, "article"),
  tutorial: t("tutorial", `{title} | ${BRAND} Tutorials`, "Step-by-step: {excerpt}", "monthly", 0.6, "article"),
  faq: t("faq", `{title} | ${BRAND} FAQ`, "{excerpt}", "monthly", 0.5),
  page: t("page", `{title} | ${BRAND}`, "{excerpt}", "monthly", 0.5),
  landing: t("landing", `{title} | ${BRAND}`, "{excerpt}", "weekly", 0.9),
  product: t("product", `{name} | ${BRAND}`, "{summary}", "weekly", 0.8, "product"),
};

/** Substitute `{var}` tokens, drop unresolved ones, and normalize spacing. */
export function renderTemplate(template: string, vars: SeoVariables): string {
  return template
    .replace(/\{(\w+)\}/g, (_m, key: string) => {
      const v = vars[key];
      return v === undefined || v === null ? "" : String(v);
    })
    .replace(/\s*\|\s*\|/g, " |")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s|-]+|[\s|-]+$/g, "")
    .trim();
}

export function clamp(raw: string, max: number): string {
  const s = raw.trim().replace(/\s+/g, " ");
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const at = cut.lastIndexOf(" ");
  return (at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[|\-\s,.;:]+$/, "") + "…";
}

export function buildTitle(template: SeoTemplate, vars: SeoVariables, override?: string | null): string {
  return clamp(override?.trim() || renderTemplate(template.title_template, vars) || BRAND, TITLE_MAX);
}

export function buildDescription(template: SeoTemplate, vars: SeoVariables, override?: string | null): string {
  const raw = override?.trim() || renderTemplate(template.description_template, vars);
  const withPrivacy =
    raw.length < DESC_MIN && !raw.includes(PRIVACY_LINE) ? `${raw} ${PRIVACY_LINE}`.trim() : raw;
  return clamp(withPrivacy, DESC_MAX);
}

export function buildKeywords(template: SeoTemplate, vars: SeoVariables, extra: string[] = []): string[] {
  const fromTemplate = template.keywords_template.map((k) => renderTemplate(k, vars)).filter(Boolean);
  return Array.from(new Set([...fromTemplate, ...extra].map((k) => k.toLowerCase()).filter(Boolean)));
}

export function templateFor(contentType: ContentType, loaded?: SeoTemplate[] | null): SeoTemplate {
  const hit = loaded?.find((tpl) => tpl.content_type === contentType);
  return hit ?? FALLBACK_TEMPLATES[contentType] ?? FALLBACK_TEMPLATES.page;
}

/** Metadata-length advisory used by the health engine and the admin UI. */
export function lengthAdvice(title: string, description: string) {
  const notes: string[] = [];
  if (title.length < TITLE_MIN) notes.push(`Title is short (${title.length}/${TITLE_MIN}+ chars).`);
  if (title.length > TITLE_MAX) notes.push(`Title exceeds ${TITLE_MAX} chars.`);
  if (description.length < DESC_MIN) notes.push(`Description is short (${description.length}/${DESC_MIN}+ chars).`);
  if (description.length > DESC_MAX) notes.push(`Description exceeds ${DESC_MAX} chars.`);
  if (/—/.test(title) || /—/.test(description)) notes.push("Em-dash found. Use a pipe or hyphen.");
  return notes;
}
