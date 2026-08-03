/**
 * Phase 9 | Enterprise SEO Engine | shared types.
 *
 * The engine is a platform service. Blog, docs, tutorials, FAQs, tools,
 * categories, products and landing pages all consume the SAME contracts
 * here. Never re-implement SEO inside a module.
 */

export type ContentType =
  | "tool"
  | "category"
  | "blog"
  | "doc"
  | "tutorial"
  | "faq"
  | "page"
  | "landing"
  | "product"
  | "developer_doc";

export type EntityKind =
  | "Organization"
  | "Person"
  | "Product"
  | "SoftwareApplication"
  | "Article"
  | "FAQPage"
  | "WebPage"
  | "Category"
  | "Brand"
  | "Thing";

export type RedirectStatus = 301 | 302 | 307 | 308;

export type IssueSeverity = "info" | "warning" | "error" | "critical";

export interface RobotsDirectives {
  index?: boolean;
  follow?: boolean;
  noarchive?: boolean;
  nosnippet?: boolean;
  maxSnippet?: number;
  maxImagePreview?: "none" | "standard" | "large";
  maxVideoPreview?: number;
}

export interface OpenGraph {
  title: string;
  description: string;
  url: string;
  type: string;
  siteName: string;
  locale: string;
  image?: string;
}

export interface TwitterCard {
  card: "summary" | "summary_large_image";
  title: string;
  description: string;
  image?: string;
}

/** Everything a page needs to render its head. Produced by the engine only. */
export interface SeoBundle {
  contentType: ContentType;
  entityId: string;
  path: string;
  locale: string;
  title: string;
  description: string;
  keywords: string[];
  canonicalUrl: string;
  robots: string;
  robotsDirectives: RobotsDirectives;
  og: OpenGraph;
  twitter: TwitterCard;
  jsonLd: Record<string, unknown>[];
  breadcrumbs: { name: string; path: string }[];
  entityIds: string[];
  lastmod?: string;
}

/** Variables a caller feeds into a template. Free-form by content type. */
export type SeoVariables = Record<string, string | number | undefined | null>;

export interface SeoTemplate {
  content_type: string;
  locale: string;
  title_template: string;
  description_template: string;
  keywords_template: string[];
  robots: string;
  og_type: string;
  changefreq: string | null;
  priority: number;
}

export interface SeoDocumentRow {
  id: string;
  content_type: string;
  entity_id: string;
  path: string;
  locale: string;
  title: string | null;
  description: string | null;
  keywords: string[];
  canonical_path: string | null;
  robots: string;
  robots_extras: Record<string, unknown>;
  og: Record<string, unknown>;
  twitter: Record<string, unknown>;
  jsonld: Record<string, unknown> | Record<string, unknown>[] | null;
  entity_ids: string[];
  variables: Record<string, unknown>;
  indexable: boolean;
  lastmod: string | null;
}

export interface SeoIssue {
  code: string;
  severity: IssueSeverity;
  message: string;
  recommendation?: string;
  path?: string;
  details?: Record<string, unknown>;
}
