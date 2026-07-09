/**
 * Wave S6 | Reusable schema.org JSON-LD builders.
 *
 * Every builder returns a plain object safe to drop into `<SEOHead jsonLd={}>`.
 * Composers should pass a `@graph` array for multi-entity pages.
 *
 * Coverage:
 *   - Organization + WebSite (with sitelinks SearchAction) for the home page.
 *   - SoftwareApplication + HowTo + FAQPage + BreadcrumbList for tool pages.
 *   - CollectionPage + ItemList for hubs.
 *   - HowTo (multi-step) for workflows.
 *
 * All URLs are absolute; callers pass paths via `@/seo/urls`.
 */
import { SITE_ORIGIN, url } from "./urls";
import type { Category, Subcategory } from "./registry/categories";
import type { Tool } from "./registry/tools";
import type { Workflow } from "./registry/workflows";
import { TOOL_MAP } from "./registry";

export const organizationLd = () => ({
  "@type": "Organization",
  "@id": `${SITE_ORIGIN}/#organization`,
  name: "DocTools",
  url: SITE_ORIGIN,
  logo: `${SITE_ORIGIN}/favicon.png`,
  sameAs: [] as string[],
});

export const websiteLd = () => ({
  "@type": "WebSite",
  "@id": `${SITE_ORIGIN}/#website`,
  url: SITE_ORIGIN,
  name: "DocTools",
  publisher: { "@id": `${SITE_ORIGIN}/#organization` },
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: `${SITE_ORIGIN}/search?q={query}` },
    "query-input": "required name=query",
  },
});

export const breadcrumbLd = (trail: { name: string; path: string }[]) => ({
  "@type": "BreadcrumbList",
  itemListElement: trail.map((t, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: t.name,
    item: url.absolute(t.path),
  })),
});

export const softwareAppLd = (t: Tool, category: Category) => ({
  "@type": "SoftwareApplication",
  "@id": `${url.absolute(url.tool(category, t))}#app`,
  name: t.name,
  description: t.description,
  url: url.absolute(url.tool(category, t)),
  applicationCategory: "UtilitiesApplication",
  operatingSystem: "Web Browser",
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  dateModified: t.updatedAt,
  ...(t.content?.author
    ? { author: { "@type": "Organization", name: t.content.author } }
    : {}),
  ...(t.content?.reviewer
    ? { reviewedBy: { "@type": "Organization", name: t.content.reviewer } }
    : {}),
});

export const howToLd = (
  name: string,
  steps: { name: string; text: string }[],
  description?: string,
) => ({
  "@type": "HowTo",
  name,
  description,
  step: steps.map((s, i) => ({
    "@type": "HowToStep",
    position: i + 1,
    name: s.name,
    text: s.text,
  })),
});

export const faqLd = (faqs: { q: string; a: string }[]) => ({
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
});

export const itemListLd = (
  name: string,
  items: { name: string; path: string }[],
) => ({
  "@type": "ItemList",
  name,
  numberOfItems: items.length,
  itemListElement: items.map((it, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: it.name,
    url: url.absolute(it.path),
  })),
});

export const collectionPageLd = (
  name: string,
  path: string,
  description: string,
) => ({
  "@type": "CollectionPage",
  name,
  url: url.absolute(path),
  description,
  publisher: { "@id": `${SITE_ORIGIN}/#organization` },
});

/** Compose the full @graph for a tool page. */
export function toolGraph(t: Tool, category: Category) {
  const graph: Record<string, unknown>[] = [
    softwareAppLd(t, category),
    breadcrumbLd([
      { name: "Home", path: "/" },
      { name: "All tools", path: "/tools" },
      { name: category.name, path: url.category(category) },
      { name: t.name, path: url.tool(category, t) },
    ]),
  ];
  if (t.howTo?.length) graph.push(howToLd(`How to ${t.name.toLowerCase()}`, t.howTo, t.answer));
  if (t.faqs?.length) graph.push(faqLd(t.faqs));
  return { "@context": "https://schema.org", "@graph": graph };
}

/** Workflow HowTo assembles step names from the referenced tools. */
export function workflowGraph(w: Workflow) {
  const stepList = w.steps
    .map((s) => {
      const tool = TOOL_MAP[s.toolId];
      if (!tool) return null;
      return { name: tool.name, text: s.purpose };
    })
    .filter(Boolean) as { name: string; text: string }[];
  return {
    "@context": "https://schema.org",
    "@graph": [
      howToLd(w.h1, stepList, w.answer),
      breadcrumbLd([
        { name: "Home", path: "/" },
        { name: "Workflows", path: url.workflows() },
        { name: w.name, path: url.workflow(w) },
      ]),
    ],
  };
}

export function categoryGraph(c: Category, tools: Tool[]) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageLd(c.name, url.category(c), c.description),
      breadcrumbLd([
        { name: "Home", path: "/" },
        { name: "All tools", path: "/tools" },
        { name: c.name, path: url.category(c) },
      ]),
      itemListLd(
        c.name,
        tools.map((t) => ({ name: t.name, path: url.tool(c, t) })),
      ),
    ],
  };
}

export function subcategoryGraph(c: Category, s: Subcategory, tools: Tool[]) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      collectionPageLd(`${s.name} | ${c.name}`, url.subcategory(c, s), s.summary),
      breadcrumbLd([
        { name: "Home", path: "/" },
        { name: c.name, path: url.category(c) },
        { name: s.name, path: url.subcategory(c, s) },
      ]),
      itemListLd(
        s.name,
        tools.map((t) => ({ name: t.name, path: url.tool(c, t) })),
      ),
    ],
  };
}
