/**
 * Wave S13 | Off-page authority & trust-signal registry.
 *
 * On-page SEO (S1-S12) gets us into the index. Off-page authority is
 * what moves us up the SERP. This module is the single source of truth
 * for the trust signals we advertise (E-E-A-T), the outbound citations
 * that anchor topical authority, and the backlink opportunities the
 * marketing team is actively working.
 *
 * Kept deterministic and typed so `<TrustSignals />`, the About page,
 * the JSON-LD Organization graph, and the outreach CSV export all read
 * from the same list.
 */

export interface Citation {
  /** Human label rendered in copy. */
  label: string;
  /** Absolute URL. Must be https. */
  url: string;
  /** Why we cite this source | shows in tooltips & audit output. */
  rationale: string;
  /** Topic tag used by `<EntityMentions>` and glossary cross-linking. */
  topic: "pdf" | "image" | "ocr" | "privacy" | "web-standards" | "accessibility";
}

/**
 * Authoritative outbound citations. Google reads outbound links as a
 * signal of topical positioning: linking to Adobe, W3C, and IETF on
 * PDF pages tells the crawler what neighborhood we live in. Never
 * link to competitors of a specific tool from that tool's page.
 */
export const OUTBOUND_CITATIONS: Citation[] = [
  {
    label: "ISO 32000-2 (PDF 2.0)",
    url: "https://www.iso.org/standard/75839.html",
    rationale: "Canonical PDF specification | cited on PDF conversion & compression pages.",
    topic: "pdf",
  },
  {
    label: "PDF/A (ISO 19005)",
    url: "https://www.iso.org/standard/71399.html",
    rationale: "Archival PDF standard | background reference only; the metadata preparation tool does not create PDF/A output.",
    topic: "pdf",
  },
  {
    label: "W3C WebP specification",
    url: "https://www.w3.org/TR/webp/",
    rationale: "Image format authority | cited on image converters.",
    topic: "image",
  },
  {
    label: "Tesseract OCR engine",
    url: "https://github.com/tesseract-ocr/tesseract",
    rationale: "Underlying OCR engine we ship | credit + link earns reciprocal traffic.",
    topic: "ocr",
  },
  {
    label: "MDN | File API",
    url: "https://developer.mozilla.org/en-US/docs/Web/API/File_API",
    rationale: "Anchors the client-side-processing story with a neutral authority.",
    topic: "web-standards",
  },
  {
    label: "WCAG 2.2",
    url: "https://www.w3.org/TR/WCAG22/",
    rationale: "Accessibility conformance target cited on the a11y page.",
    topic: "accessibility",
  },
];

export interface TrustSignal {
  /** Short label used on the About/Trust page. */
  label: string;
  /** Long-form value shown to users and search engines. */
  value: string;
  /** Optional href for a supporting document. */
  href?: string;
  /** Whether to include in schema.org/Organization credentials. */
  schemaWorthy: boolean;
}

export const TRUST_SIGNALS: TrustSignal[] = [
  {
    label: "Files never leave your browser",
    value: "All processing runs on your device via WebAssembly and Web Workers. No upload endpoint exists.",
    href: "/privacy",
    schemaWorthy: true,
  },
  {
    label: "Open architecture",
    value: "Client-side stack is auditable; third-party libraries and their versions are published in the release notes.",
    href: "/changelog",
    schemaWorthy: false,
  },
  {
    label: "No signup required",
    value: "Every free tool is fully usable without an account. Optional accounts sync favorites and history.",
    schemaWorthy: true,
  },
  {
    label: "Security disclosure",
    value: "security.txt published under /.well-known/ per RFC 9116.",
    href: "/.well-known/security.txt",
    schemaWorthy: true,
  },
  {
    label: "Accessibility target",
    value: "WCAG 2.2 AA across landing, hub, and tool routes; audited each release.",
    href: "/accessibility",
    schemaWorthy: true,
  },
];

export interface BacklinkTarget {
  /** Domain we want a link from. */
  domain: string;
  /** Nature of the placement we are pursuing. */
  kind:
    | "listicle"     // "Best free PDF tools 2026"
    | "resource"     // library/uni resource pages
    | "integration"  // tool directories, marketplaces
    | "editorial"    // journalism / how-to guides
    | "community";   // Reddit/HN/Stack Exchange contributions
  /** Angle or hook used in the outreach. */
  angle: string;
  /** Highest-value linkable asset for this target. */
  landingUrl: string;
  /** Priority bucket. */
  priority: "P0" | "P1" | "P2";
}

/**
 * Seed backlink targets. The marketing team edits this file; every
 * change is a code review so we keep an audit trail and can diff over
 * time. Actual outreach status lives in the CRM, not here.
 */
export const BACKLINK_TARGETS: BacklinkTarget[] = [
  {
    domain: "producthunt.com",
    kind: "listicle",
    angle: "Client-side PDF suite | no upload, no signup. Novel privacy angle.",
    landingUrl: "/",
    priority: "P0",
  },
  {
    domain: "alternativeto.net",
    kind: "integration",
    angle: "List DocTools as an alternative to SmallPDF / iLovePDF with the privacy differentiator.",
    landingUrl: "/",
    priority: "P0",
  },
  {
    domain: "github.com/awesome-selfhosted",
    kind: "resource",
    angle: "Meets the self-hosted criteria (fully client-side, no server dependency).",
    landingUrl: "/",
    priority: "P1",
  },
  {
    domain: "en.wikipedia.org",
    kind: "editorial",
    angle: "Cite implementation notes only after strict PDF/A output is independently validated.",
    landingUrl: "/tools/pdf-to-pdfa",
    priority: "P2",
  },
];

/** Export a flat CSV string for the marketing team's outreach tracker. */
export function backlinkTargetsCsv(): string {
  const header = ["domain", "kind", "priority", "landingUrl", "angle"].join(",");
  const rows = BACKLINK_TARGETS.map((t) =>
    [t.domain, t.kind, t.priority, t.landingUrl, JSON.stringify(t.angle)].join(",")
  );
  return [header, ...rows].join("\n");
}
