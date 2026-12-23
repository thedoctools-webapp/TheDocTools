/**
 * One source for a tool page's title, description, heading and structured
 * data. The live page (ToolPageLayout, UtilityToolLayout) and the build-time
 * copy (scripts/prerender-tools.ts) both call this, so a reader that runs
 * scripts and one that does not see the same values.
 */
import { getToolPageSEO, SITE_ORIGIN } from "@/lib/seoConfig";

export interface ToolFaq {
  q: string;
  a: string;
}

export interface ToolHead {
  title: string;
  description: string;
  canonical: string;
  h1: string;
  jsonLd: Record<string, unknown>;
}

export function toolHead(pathname: string, title: string, description: string, faqs: ToolFaq[] = []): ToolHead {
  const path = pathname.replace(/\/+$/, "") || "/";
  const seo = getToolPageSEO(path, title, description);
  const canonical = `${SITE_ORIGIN}${path}`;
  const pageTitle = seo.title || `${title} | DocTools`;
  const pageDescription = seo.description || description;

  return {
    title: pageTitle,
    description: pageDescription,
    canonical,
    h1: title,
    jsonLd: {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": ["SoftwareApplication", "WebApplication"],
          name: title,
          description: pageDescription,
          applicationCategory: "UtilitiesApplication",
          browserRequirements: "Requires JavaScript. Runs in any modern browser.",
          operatingSystem: "Any",
          url: canonical,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
          publisher: { "@type": "Organization", name: "DocTools", url: SITE_ORIGIN },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
            { "@type": "ListItem", position: 2, name: "All Tools", item: `${SITE_ORIGIN}/tools` },
            { "@type": "ListItem", position: 3, name: title, item: canonical },
          ],
        },
        // Mirrors the questions shown on the page word for word; left out when the page shows none.
        ...(faqs.length > 0
          ? [
              {
                "@type": "FAQPage",
                mainEntity: faqs.map((f) => ({
                  "@type": "Question",
                  name: f.q,
                  acceptedAnswer: { "@type": "Answer", text: f.a },
                })),
              },
            ]
          : []),
      ],
    },
  };
}
