import { useEffect } from "react";
import { categories } from "@/lib/toolCategories";
import { SITE_ORIGIN } from "@/lib/seoConfig";

interface SEOHeadProps {
  title: string;
  description: string;
  canonical?: string;
  ogImage?: string;
  jsonLd?: Record<string, unknown>;
}

const slugify = (s: string) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// Build pathname -> { toolTitle, categoryLabel } lookup once.
const toolLookup: Record<string, { title: string; category: string }> = (() => {
  const map: Record<string, { title: string; category: string }> = {};
  for (const cat of categories) {
    for (const tool of cat.tools) {
      if (!map[tool.href]) map[tool.href] = { title: tool.title, category: cat.label };
    }
  }
  return map;
})();

const SEOHead = ({ title, description, canonical, ogImage, jsonLd }: SEOHeadProps) => {
  useEffect(() => {
    document.title = title;

    const setMeta = (name: string, content: string, attr = "name") => {
      let el = document.querySelector(`meta[${attr}="${name}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, name);
        document.head.appendChild(el);
      }
      el.setAttribute("content", content);
    };

    setMeta("description", description);
    setMeta("og:title", title, "property");
    setMeta("og:description", description, "property");
    setMeta("og:type", "website", "property");
    if (ogImage) setMeta("og:image", ogImage, "property");
    setMeta("twitter:card", "summary_large_image");
    setMeta("twitter:title", title);
    setMeta("twitter:description", description);

    // Canonical
    let link = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    const url = canonical || window.location.origin + window.location.pathname;
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      document.head.appendChild(link);
    }
    link.setAttribute("href", url);
    setMeta("og:url", url, "property");

    // Main JSON-LD (per-page override)
    const existingLd = document.querySelector('script[data-seo-ld]');
    if (existingLd) existingLd.remove();
    if (jsonLd) {
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.setAttribute("data-seo-ld", "true");
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }

    // Auto BreadcrumbList for known tool routes.
    const existingCrumb = document.querySelector('script[data-seo-crumb]');
    if (existingCrumb) existingCrumb.remove();
    const path = window.location.pathname;
    const tool = toolLookup[path];
    if (tool) {
      const crumb = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "All Tools", item: `${SITE_ORIGIN}/tools` },
          { "@type": "ListItem", position: 3, name: tool.category, item: `${SITE_ORIGIN}/tools/${slugify(tool.category)}` },
          { "@type": "ListItem", position: 4, name: tool.title, item: `${SITE_ORIGIN}${path}` },
        ],
      };
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.setAttribute("data-seo-crumb", "true");
      script.textContent = JSON.stringify(crumb);
      document.head.appendChild(script);
    }

    return () => {
      const ld = document.querySelector('script[data-seo-ld]');
      if (ld) ld.remove();
      const crumb = document.querySelector('script[data-seo-crumb]');
      if (crumb) crumb.remove();
    };
  }, [title, description, canonical, ogImage, jsonLd]);

  return null;
};

export default SEOHead;

