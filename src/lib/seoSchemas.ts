// Reusable JSON-LD builders for per-route SEO. Consumed by SEOHead's `jsonLd`
// prop. Keep every helper pure so callers can compose (e.g. spread a tool +
// FAQ + HowTo into a single array).

import { SITE_ORIGIN } from "@/lib/seoConfig";

export interface FaqItem {
  q: string;
  a: string;
}

export interface HowToStep {
  name: string;
  text: string;
}

/** SoftwareApplication entry for a single browser-based tool. */
export function softwareApplicationLD(input: {
  name: string;
  description: string;
  path: string;
  category?: string;
  operatingSystem?: string;
  price?: string;
  ratingValue?: number;
  ratingCount?: number;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: input.name,
    description: input.description,
    url: `${SITE_ORIGIN}${input.path}`,
    applicationCategory: input.category ?? "UtilitiesApplication",
    operatingSystem: input.operatingSystem ?? "Web Browser",
    offers: {
      "@type": "Offer",
      price: input.price ?? "0",
      priceCurrency: "USD",
    },
    ...(input.ratingValue && input.ratingCount
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: input.ratingValue,
            ratingCount: input.ratingCount,
          },
        }
      : {}),
  };
}

/** HowTo schema | improves Google rich results and AI-search citation odds. */
export function howToLD(input: { name: string; description?: string; steps: HowToStep[] }) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    step: input.steps.map((s, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      name: s.name,
      text: s.text,
    })),
  };
}

/** FAQPage schema | favored by both traditional and AI search. */
export function faqLD(items: FaqItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

/** Article schema for blog posts and long-form docs. */
export function articleLD(input: {
  headline: string;
  description?: string;
  path: string;
  datePublished: string;
  dateModified?: string;
  author?: string;
  image?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.headline,
    ...(input.description ? { description: input.description } : {}),
    mainEntityOfPage: `${SITE_ORIGIN}${input.path}`,
    datePublished: input.datePublished,
    dateModified: input.dateModified ?? input.datePublished,
    author: { "@type": "Organization", name: input.author ?? "DocTools" },
    publisher: {
      "@type": "Organization",
      name: "DocTools",
      logo: { "@type": "ImageObject", url: `${SITE_ORIGIN}/favicon.ico` },
    },
    ...(input.image ? { image: input.image } : {}),
  };
}
