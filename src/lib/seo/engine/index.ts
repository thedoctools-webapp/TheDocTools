/**
 * SEO Engine | public facade.
 *
 * Every indexable surface consumes the engine through `buildSeo()` (pure,
 * synchronous, deterministic) or `loadSeoBundle()` (adds DB overrides,
 * canonical aliases and template rows). Pages must never hand-write titles,
 * descriptions, canonicals, robots values or JSON-LD.
 */
import { supabase } from "@/integrations/supabase/client";
import { absolute, normalizePath, resolveCanonical } from "./canonical";
import { buildBreadcrumbs, type BreadcrumbNode } from "./links";
import { effectiveRobots, detectEnvironment } from "./robots";
import { breadcrumbNode, graph, organizationNode, webPageNode, webSiteNode } from "./schema";
import { BRAND, buildDescription, buildKeywords, buildTitle, templateFor } from "./templates";
import type { ContentType, SeoBundle, SeoTemplate, SeoVariables, RobotsDirectives } from "./types";

export * from "./types";
export * from "./canonical";
export * from "./robots";
export * from "./schema";
export * from "./templates";
export * from "./links";
export * from "./chunking";
export * from "./health";

const SITE_NAME = BRAND;
const DEFAULT_OG_IMAGE = "/og-default.png";

export interface BuildSeoInput {
  contentType: ContentType;
  entityId: string;
  path: string;
  locale?: string;
  /** Template variables: name, title, category, summary, excerpt, ... */
  variables?: SeoVariables;
  /** Editorial overrides. Only set these from CMS data, never inline copy. */
  overrides?: {
    title?: string | null;
    description?: string | null;
    canonicalPath?: string | null;
    robots?: string | null;
    robotsExtras?: Partial<RobotsDirectives>;
    ogImage?: string | null;
    keywords?: string[];
    indexable?: boolean;
  };
  /** Extra schema.org nodes for this page (built with the schema engine). */
  extraNodes?: Record<string, unknown>[];
  breadcrumbLabels?: Record<string, string>;
  entityIds?: string[];
  lastmod?: string;
  templates?: SeoTemplate[] | null;
  canonicalAliases?: Record<string, string>;
  host?: string;
}

/** Pure bundle builder. Safe in tests, SSR-free, no network. */
export function buildSeo(input: BuildSeoInput): SeoBundle {
  const locale = input.locale ?? "en";
  const path = normalizePath(input.path);
  const template = templateFor(input.contentType, input.templates);
  const vars: SeoVariables = { brand: BRAND, ...input.variables };

  const title = buildTitle(template, vars, input.overrides?.title);
  const description = buildDescription(template, vars, input.overrides?.description);
  const keywords = buildKeywords(template, vars, input.overrides?.keywords ?? []);
  const canonicalUrl = resolveCanonical({
    path,
    override: input.overrides?.canonicalPath,
    aliases: input.canonicalAliases,
  });

  const robots = effectiveRobots({
    robots: input.overrides?.robots ?? template.robots,
    extras: input.overrides?.robotsExtras,
    indexable: input.overrides?.indexable,
    environment: detectEnvironment(input.host),
  });

  const image = absolute(input.overrides?.ogImage ?? DEFAULT_OG_IMAGE);
  const breadcrumbs: BreadcrumbNode[] = buildBreadcrumbs(path, input.breadcrumbLabels);

  const nodes = [
    organizationNode({ name: SITE_NAME, logo: absolute("/favicon.ico") }),
    webSiteNode({ name: SITE_NAME, searchPath: "/tools" }),
    webPageNode({ path, name: title, description, inLanguage: locale, dateModified: input.lastmod }),
    breadcrumbNode(breadcrumbs),
    ...(input.extraNodes ?? []),
  ];

  return {
    contentType: input.contentType,
    entityId: input.entityId,
    path,
    locale,
    title,
    description,
    keywords,
    canonicalUrl,
    robots: robots.value,
    robotsDirectives: robots.directives,
    og: {
      title,
      description,
      url: canonicalUrl,
      type: template.og_type,
      siteName: SITE_NAME,
      locale: locale === "en" ? "en_US" : locale,
      image,
    },
    twitter: { card: "summary_large_image", title, description, image },
    jsonLd: [graph(nodes)],
    breadcrumbs,
    entityIds: input.entityIds ?? [],
    lastmod: input.lastmod,
  };
}

// ------------------------------------------------------------------ data layer

let templateCache: { at: number; rows: SeoTemplate[] } | null = null;
const TEMPLATE_TTL_MS = 5 * 60 * 1000;

export async function loadTemplates(): Promise<SeoTemplate[] | null> {
  if (templateCache && Date.now() - templateCache.at < TEMPLATE_TTL_MS) return templateCache.rows;
  try {
    const { data } = await supabase
      .from("seo_templates")
      .select("content_type, locale, title_template, description_template, keywords_template, robots, og_type, changefreq, priority")
      .eq("is_active", true);
    if (!data) return null;
    templateCache = { at: Date.now(), rows: data as unknown as SeoTemplate[] };
    return templateCache.rows;
  } catch {
    return null;
  }
}

/** Fetch the stored SEO document for a path, if the engine has one. */
export async function loadSeoDocument(path: string, locale = "en") {
  try {
    const { data } = await supabase
      .from("seo_documents")
      .select("*")
      .eq("path", normalizePath(path))
      .eq("locale", locale)
      .is("deleted_at", null)
      .maybeSingle();
    return data ?? null;
  } catch {
    return null;
  }
}

/**
 * Full bundle: templates + stored overrides + canonical aliases.
 * Degrades to the pure builder on any network failure so a page always
 * ships valid metadata.
 */
export async function loadSeoBundle(input: BuildSeoInput): Promise<SeoBundle> {
  const [templates, doc] = await Promise.all([
    input.templates === undefined ? loadTemplates() : Promise.resolve(input.templates),
    loadSeoDocument(input.path, input.locale ?? "en"),
  ]);
  return buildSeo({
    ...input,
    templates,
    overrides: {
      ...input.overrides,
      title: doc?.title ?? input.overrides?.title,
      description: doc?.description ?? input.overrides?.description,
      canonicalPath: doc?.canonical_path ?? input.overrides?.canonicalPath,
      robots: doc?.robots ?? input.overrides?.robots,
      keywords: (doc?.keywords as string[] | null) ?? input.overrides?.keywords,
      indexable: doc?.indexable ?? input.overrides?.indexable,
    },
    entityIds: (doc?.entity_ids as string[] | null) ?? input.entityIds,
    lastmod: doc?.lastmod ?? input.lastmod,
  });
}

/**
 * Register / refresh the SEO document for an entity. Called by content
 * publishers (CMS, tool lifecycle, blog publish) so the engine owns the
 * canonical record used by sitemaps, audits and AI retrieval.
 */
export async function upsertSeoDocument(bundle: SeoBundle, extras?: { variables?: SeoVariables }) {
  const payload = {
    content_type: bundle.contentType,
    entity_id: bundle.entityId,
    path: bundle.path,
    locale: bundle.locale,
    title: bundle.title,
    description: bundle.description,
    keywords: bundle.keywords,
    canonical_path: new URL(bundle.canonicalUrl).pathname,
    robots: bundle.robots,
    og: bundle.og as unknown as Record<string, never>,
    twitter: bundle.twitter as unknown as Record<string, never>,
    jsonld: (bundle.jsonLd[0] ?? null) as unknown as Record<string, never>,
    entity_ids: bundle.entityIds,
    variables: (extras?.variables ?? {}) as unknown as Record<string, never>,
    indexable: bundle.robotsDirectives.index !== false,
    lastmod: bundle.lastmod ?? new Date().toISOString(),
  };
  const { error } = await supabase
    .from("seo_documents")
    .upsert([payload], { onConflict: "content_type,entity_id,locale,tenant_id" });
  if (error) throw error;
}

/** Resolve a legacy path through the redirect engine (loop/chain safe). */
export async function resolveRedirect(path: string) {
  try {
    const { data } = await supabase.rpc("seo_resolve_redirect", { _path: normalizePath(path) });
    const row = Array.isArray(data) ? data[0] : data;
    return row ? { target: row.target_path as string, status: row.status_code as number, hops: row.hops as number } : null;
  } catch {
    return null;
  }
}

export async function countRedirectHit(sourcePath: string) {
  try {
    await supabase.rpc("seo_count_redirect_hit", { _source: normalizePath(sourcePath) });
  } catch {
    /* telemetry only */
  }
}

export async function seoHealthSnapshot() {
  const { data, error } = await supabase.rpc("seo_health_snapshot");
  if (error) throw error;
  return data as Record<string, number>;
}

/** Call the SEO engine API (audits, sitemap regeneration, link mining). */
export async function callSeoEngine<T = unknown>(action: string, payload: Record<string, unknown> = {}) {
  const { data, error } = await supabase.functions.invoke("seo-engine", { body: { action, ...payload } });
  if (error) throw error;
  return data as T;
}
