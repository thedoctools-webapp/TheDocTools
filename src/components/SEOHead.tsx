import { Helmet } from "react-helmet-async";
import { categories } from "@/lib/toolCategories";
import { SITE_ORIGIN } from "@/lib/seoConfig";

interface SEOHeadProps {
  title: string;
  description: string;
  canonical?: string;
  ogImage?: string;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
  noindex?: boolean;
}

const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Build pathname -> { title, category } lookup once.
const toolLookup: Record<string, { title: string; category: string }> = (() => {
  const map: Record<string, { title: string; category: string }> = {};
  for (const cat of categories) {
    for (const tool of cat.tools) {
      if (!map[tool.href]) map[tool.href] = { title: tool.title, category: cat.label };
    }
  }
  return map;
})();

/**
 * Per-route head metadata via react-helmet-async.
 *
 * Emits title, description, canonical, Open Graph, Twitter, optional
 * JSON-LD (single object or array), and an auto BreadcrumbList for
 * known tool routes. Deduplicates against the static tags in
 * `index.html` so social crawlers still fall back cleanly when JS is off.
 */
const SEOHead = ({ title, description, canonical, ogImage, jsonLd, noindex }: SEOHeadProps) => {
  const path = typeof window !== "undefined" ? window.location.pathname : "/";
  const url = canonical || `${SITE_ORIGIN}${path}`;

  const jsonLdArray = jsonLd
    ? Array.isArray(jsonLd)
      ? jsonLd
      : [jsonLd]
    : [];

  // Auto BreadcrumbList + SoftwareApplication for known tool routes.
  const tool = toolLookup[path];
  if (tool) {
    // Skip auto-injection if the caller already provided a SoftwareApplication.
    const hasSoftwareApp = jsonLdArray.some(
      (ld) => (ld as { "@type"?: string })["@type"] === "SoftwareApplication",
    );
    if (!hasSoftwareApp) {
      jsonLdArray.push({
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: tool.title,
        description,
        url: `${SITE_ORIGIN}${path}`,
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Web Browser",
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      });
    }
    jsonLdArray.push({
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
        { "@type": "ListItem", position: 2, name: "All Tools", item: `${SITE_ORIGIN}/tools` },
        {
          "@type": "ListItem",
          position: 3,
          name: tool.category,
          item: `${SITE_ORIGIN}/tools/${slugify(tool.category)}`,
        },
        { "@type": "ListItem", position: 4, name: tool.title, item: `${SITE_ORIGIN}${path}` },
      ],
    });
  }


  return (
    <Helmet prioritizeSeoTags>
      <title>{title}</title>
      <meta name="description" content={description} />
      {noindex ? <meta name="robots" content="noindex,nofollow" /> : null}
      <link rel="canonical" href={url} />

      <link rel="alternate" hrefLang="x-default" href={url} />
      <link rel="alternate" hrefLang="en" href={url} />

      <meta property="og:site_name" content="DocTools" />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content="website" />
      <meta property="og:url" content={url} />
      {ogImage ? <meta property="og:image" content={ogImage} /> : null}


      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      {ogImage ? <meta name="twitter:image" content={ogImage} /> : null}

      {jsonLdArray.map((ld, i) => (
        <script key={i} type="application/ld+json">
          {JSON.stringify(ld)}
        </script>
      ))}
    </Helmet>
  );
};

export default SEOHead;
