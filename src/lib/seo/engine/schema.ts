/**
 * Schema.org engine + validation.
 *
 * Only emits schema that reflects content the page actually renders: every
 * builder takes the visible values as input. Validation runs on the built
 * graph so bad structured data is caught before it ships.
 */
import { absolute } from "./canonical";
import type { EntityKind, SeoIssue } from "./types";

type Node = Record<string, unknown>;

export const ORG_ID = `${absolute("/")}#organization`;
export const SITE_ID = `${absolute("/")}#website`;

export function organizationNode(input: { name: string; url?: string; logo?: string; sameAs?: string[] }): Node {
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: input.name,
    url: input.url ?? absolute("/"),
    ...(input.logo ? { logo: { "@type": "ImageObject", url: input.logo } } : {}),
    ...(input.sameAs?.length ? { sameAs: input.sameAs } : {}),
  };
}

export function webSiteNode(input: { name: string; searchPath?: string }): Node {
  return {
    "@type": "WebSite",
    "@id": SITE_ID,
    name: input.name,
    url: absolute("/"),
    publisher: { "@id": ORG_ID },
    ...(input.searchPath
      ? {
          potentialAction: {
            "@type": "SearchAction",
            target: { "@type": "EntryPoint", urlTemplate: `${absolute(input.searchPath)}?q={search_term_string}` },
            "query-input": "required name=search_term_string",
          },
        }
      : {}),
  };
}

export function webPageNode(input: {
  path: string;
  name: string;
  description: string;
  inLanguage?: string;
  dateModified?: string;
}): Node {
  return {
    "@type": "WebPage",
    "@id": `${absolute(input.path)}#webpage`,
    url: absolute(input.path),
    name: input.name,
    description: input.description,
    inLanguage: input.inLanguage ?? "en",
    isPartOf: { "@id": SITE_ID },
    ...(input.dateModified ? { dateModified: input.dateModified } : {}),
  };
}

export function softwareApplicationNode(input: {
  path: string;
  name: string;
  description: string;
  category?: string;
  fileTypes?: string[];
}): Node {
  return {
    "@type": "SoftwareApplication",
    "@id": `${absolute(input.path)}#software`,
    name: input.name,
    description: input.description,
    url: absolute(input.path),
    applicationCategory: input.category ?? "UtilitiesApplication",
    operatingSystem: "Web Browser",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    ...(input.fileTypes?.length ? { fileFormat: input.fileTypes } : {}),
    publisher: { "@id": ORG_ID },
  };
}

export function articleNode(input: {
  path: string;
  headline: string;
  description?: string;
  datePublished: string;
  dateModified?: string;
  authorName?: string;
  image?: string;
  type?: "Article" | "BlogPosting" | "TechArticle";
}): Node {
  return {
    "@type": input.type ?? "Article",
    "@id": `${absolute(input.path)}#article`,
    headline: input.headline,
    ...(input.description ? { description: input.description } : {}),
    mainEntityOfPage: { "@id": `${absolute(input.path)}#webpage` },
    datePublished: input.datePublished,
    dateModified: input.dateModified ?? input.datePublished,
    author: { "@type": "Person", name: input.authorName ?? "TheDocTools Team" },
    publisher: { "@id": ORG_ID },
    ...(input.image ? { image: input.image } : {}),
  };
}

export function faqPageNode(items: { q: string; a: string }[], path: string): Node {
  return {
    "@type": "FAQPage",
    "@id": `${absolute(path)}#faq`,
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function howToNode(input: { path: string; name: string; steps: { name: string; text: string }[] }): Node {
  return {
    "@type": "HowTo",
    "@id": `${absolute(input.path)}#howto`,
    name: input.name,
    step: input.steps.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.name, text: s.text })),
  };
}

export function breadcrumbNode(trail: { name: string; path: string }[]): Node {
  return {
    "@type": "BreadcrumbList",
    itemListElement: trail.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: c.name,
      item: absolute(c.path),
    })),
  };
}

export function itemListNode(items: { name: string; path: string }[], name: string): Node {
  return {
    "@type": "ItemList",
    name,
    numberOfItems: items.length,
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      url: absolute(it.path),
    })),
  };
}

export function entityNode(input: {
  kind: EntityKind;
  slug: string;
  name: string;
  description?: string;
  url?: string;
  sameAs?: string[];
}): Node {
  return {
    "@type": input.kind,
    "@id": `${absolute("/")}#entity/${input.slug}`,
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    ...(input.url ? { url: absolute(input.url) } : {}),
    ...(input.sameAs?.length ? { sameAs: input.sameAs } : {}),
  };
}

/** Compose a single `@graph` document. */
export function graph(nodes: Node[]): Record<string, unknown> {
  return { "@context": "https://schema.org", "@graph": nodes.filter(Boolean) };
}

// ---------------------------------------------------------------- validation

const REQUIRED_BY_TYPE: Record<string, string[]> = {
  Organization: ["name", "url"],
  WebSite: ["name", "url"],
  WebPage: ["name", "url"],
  Article: ["headline", "datePublished", "author"],
  BlogPosting: ["headline", "datePublished", "author"],
  TechArticle: ["headline", "datePublished", "author"],
  SoftwareApplication: ["name", "applicationCategory", "offers"],
  Product: ["name"],
  FAQPage: ["mainEntity"],
  HowTo: ["name", "step"],
  BreadcrumbList: ["itemListElement"],
  ItemList: ["itemListElement"],
  Person: ["name"],
};

const URL_FIELDS = ["url", "image", "logo", "item", "sameAs"];

function isHttpUrl(v: unknown): boolean {
  if (typeof v !== "string") return false;
  return /^https:\/\/[^\s"']+$/i.test(v);
}

/** Validate a graph: required props, data types, URLs, contradictions. */
export function validateGraph(doc: Record<string, unknown>): SeoIssue[] {
  const issues: SeoIssue[] = [];
  const nodes = (doc["@graph"] as Node[] | undefined) ?? [doc as Node];
  const seenIds = new Set<string>();

  for (const node of nodes) {
    const type = String(node["@type"] ?? "");
    if (!type) {
      issues.push({ code: "schema.missing_type", severity: "error", message: "Schema node has no @type" });
      continue;
    }
    const required = REQUIRED_BY_TYPE[type];
    if (!required) {
      issues.push({
        code: "schema.unsupported_type",
        severity: "info",
        message: `Schema type ${type} is not in the supported set`,
        recommendation: "Register the type in the schema engine or remove it.",
      });
    }
    for (const key of required ?? []) {
      const value = node[key];
      if (value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0)) {
        issues.push({
          code: "schema.missing_property",
          severity: "error",
          message: `${type} is missing required property "${key}"`,
          details: { type, key },
        });
      }
    }
    for (const field of URL_FIELDS) {
      const value = node[field];
      const values = Array.isArray(value) ? value : value === undefined ? [] : [value];
      for (const v of values) {
        if (typeof v === "string" && !isHttpUrl(v)) {
          issues.push({
            code: "schema.invalid_url",
            severity: "warning",
            message: `${type}.${field} is not an absolute https URL`,
            details: { value: v },
          });
        }
      }
    }
    const id = node["@id"];
    if (typeof id === "string") {
      if (seenIds.has(id))
        issues.push({ code: "schema.duplicate_id", severity: "warning", message: `Duplicate @id ${id}` });
      seenIds.add(id);
    }
    if (type === "FAQPage") {
      const entities = node.mainEntity;
      if (Array.isArray(entities) && entities.length === 0)
        issues.push({ code: "schema.empty_faq", severity: "error", message: "FAQPage has no questions" });
    }
    if ((type === "Article" || type === "BlogPosting") && typeof node.dateModified === "string" && typeof node.datePublished === "string") {
      if (node.dateModified < node.datePublished)
        issues.push({
          code: "schema.contradictory_dates",
          severity: "error",
          message: "dateModified is earlier than datePublished",
        });
    }
  }

  // Relationship integrity: every @id reference must resolve inside the graph
  const ids = new Set(nodes.map((n) => n["@id"]).filter((v): v is string => typeof v === "string"));
  const refs = JSON.stringify(nodes).match(/"@id":"([^"]+)"/g) ?? [];
  for (const raw of refs) {
    const value = raw.slice(8, -1);
    if (!ids.has(value) && value.includes("#") && !value.startsWith("http")) {
      issues.push({ code: "schema.dangling_reference", severity: "warning", message: `Unresolved @id reference ${value}` });
    }
  }
  return issues;
}
