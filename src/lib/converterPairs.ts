// Programmatic SEO: format-to-format landing pages.
// Each entry maps a keyword-rich URL slug to a canonical tool + copy blocks.
// Consumed by /convert/:pair and by the sitemap generator.

export interface ConverterPair {
  slug: string;             // URL: /convert/{slug}
  from: string;             // e.g. "JPG"
  to: string;               // e.g. "PDF"
  toolHref: string;         // canonical tool path
  toolTitle: string;
  aliases?: string[];       // extra spellings the intro copy mentions
  useCases: string[];
  faqs: { q: string; a: string }[];
}

const commonFaq = (from: string, to: string) => [
  {
    q: `Is converting ${from} to ${to} free?`,
    a: `Yes. DocTools processes files entirely in your browser, so ${from} to ${to} conversion is free with no signup, no watermarks, and no file-size gimmicks.`,
  },
  {
    q: `Are my files uploaded to a server?`,
    a: `No. Files never leave your device. The ${from} to ${to} converter runs client-side, which means your documents stay private even on public networks.`,
  },
  {
    q: `Does the converter work on mobile?`,
    a: `Yes. The ${from} to ${to} tool is a progressive web app and works on iOS, Android, and desktop browsers alike.`,
  },
];

export const converterPairs: ConverterPair[] = [
  {
    slug: "jpg-to-pdf",
    from: "JPG",
    to: "PDF",
    toolHref: "/jpg-to-pdf",
    toolTitle: "JPG to PDF Converter",
    aliases: ["jpeg to pdf", "photo to pdf", "picture to pdf"],
    useCases: [
      "Combine phone photos into a single PDF for expense reports",
      "Turn scanned receipts into an archivable document",
      "Prepare portfolios and photo submissions in PDF format",
    ],
    faqs: commonFaq("JPG", "PDF"),
  },
  {
    slug: "jpeg-to-pdf",
    from: "JPEG",
    to: "PDF",
    toolHref: "/jpg-to-pdf",
    toolTitle: "JPEG to PDF Converter",
    aliases: ["jpg to pdf"],
    useCases: [
      "Bundle .jpeg scans into a single PDF for email",
      "Archive photo evidence in a single searchable file",
      "Create a print-ready booklet from JPEG images",
    ],
    faqs: commonFaq("JPEG", "PDF"),
  },
  {
    slug: "png-to-pdf",
    from: "PNG",
    to: "PDF",
    toolHref: "/png-to-pdf",
    toolTitle: "PNG to PDF Converter",
    useCases: [
      "Preserve transparency-free screenshots inside a PDF report",
      "Combine UI mockups into a single review-ready PDF",
      "Turn design comps into portable proofs for clients",
    ],
    faqs: commonFaq("PNG", "PDF"),
  },
  {
    slug: "webp-to-pdf",
    from: "WebP",
    to: "PDF",
    toolHref: "/jpg-to-pdf",
    toolTitle: "WebP to PDF Converter",
    useCases: [
      "Convert modern WebP screenshots into shareable PDFs",
      "Bundle WebP product photos for print-ready catalogs",
      "Archive WebP assets in a universally readable format",
    ],
    faqs: commonFaq("WebP", "PDF"),
  },
  {
    slug: "heic-to-pdf",
    from: "HEIC",
    to: "PDF",
    toolHref: "/jpg-to-pdf",
    toolTitle: "HEIC to PDF Converter",
    aliases: ["iphone photo to pdf"],
    useCases: [
      "Convert iPhone HEIC photos into universally shareable PDFs",
      "Batch-convert vacation snapshots into a photo book",
      "Prepare HEIC receipts for reimbursement submissions",
    ],
    faqs: commonFaq("HEIC", "PDF"),
  },
  {
    slug: "word-to-pdf",
    from: "Word",
    to: "PDF",
    toolHref: "/word-to-pdf",
    toolTitle: "Word to PDF Converter",
    aliases: ["docx to pdf", "doc to pdf"],
    useCases: [
      "Send tamper-proof contracts and offer letters",
      "Preserve fonts and layout when sharing manuscripts",
      "Prepare final proposals with predictable pagination",
    ],
    faqs: commonFaq("Word", "PDF"),
  },
  {
    slug: "docx-to-pdf",
    from: "DOCX",
    to: "PDF",
    toolHref: "/word-to-pdf",
    toolTitle: "DOCX to PDF Converter",
    useCases: [
      "Freeze DOCX layout before circulating for signatures",
      "Publish a Word draft as a stable, printable release",
      "Combine multiple DOCX drafts into one packaged PDF",
    ],
    faqs: commonFaq("DOCX", "PDF"),
  },
  {
    slug: "excel-to-pdf",
    from: "Excel",
    to: "PDF",
    toolHref: "/excel-to-pdf",
    toolTitle: "Excel to PDF Converter",
    aliases: ["xlsx to pdf", "spreadsheet to pdf"],
    useCases: [
      "Distribute a read-only invoice from an Excel template",
      "Attach quarterly reports to email without breaking formatting",
      "Archive spreadsheets in a fixed-layout format",
    ],
    faqs: commonFaq("Excel", "PDF"),
  },
  {
    slug: "xlsx-to-pdf",
    from: "XLSX",
    to: "PDF",
    toolHref: "/excel-to-pdf",
    toolTitle: "XLSX to PDF Converter",
    useCases: [
      "Convert budget XLSX files into email-friendly PDFs",
      "Freeze data snapshots for compliance archives",
      "Share XLSX dashboards with stakeholders who lack Excel",
    ],
    faqs: commonFaq("XLSX", "PDF"),
  },
  {
    slug: "ppt-to-pdf",
    from: "PowerPoint",
    to: "PDF",
    toolHref: "/ppt-to-pdf",
    toolTitle: "PowerPoint to PDF Converter",
    aliases: ["pptx to pdf", "slides to pdf"],
    useCases: [
      "Distribute pitch decks with locked fonts and animations flattened",
      "Post PDF handouts of a keynote for attendees",
      "Send investor decks that render identically everywhere",
    ],
    faqs: commonFaq("PowerPoint", "PDF"),
  },
  {
    slug: "pptx-to-pdf",
    from: "PPTX",
    to: "PDF",
    toolHref: "/ppt-to-pdf",
    toolTitle: "PPTX to PDF Converter",
    useCases: [
      "Ship PPTX training decks to LMS platforms as PDFs",
      "Archive board presentations for records retention",
      "Bundle multiple PPTX files into a single review PDF",
    ],
    faqs: commonFaq("PPTX", "PDF"),
  },
  {
    slug: "html-to-pdf",
    from: "HTML",
    to: "PDF",
    toolHref: "/html-to-pdf",
    toolTitle: "HTML to PDF Converter",
    aliases: ["webpage to pdf", "url to pdf"],
    useCases: [
      "Save clean articles for offline reading",
      "Turn design system pages into shareable style guides",
      "Snapshot legal terms of service for archives",
    ],
    faqs: commonFaq("HTML", "PDF"),
  },
  {
    slug: "pdf-to-word",
    from: "PDF",
    to: "Word",
    toolHref: "/pdf-to-word",
    toolTitle: "PDF to Word Converter",
    aliases: ["pdf to docx"],
    useCases: [
      "Recover editable text from a legacy contract PDF",
      "Reuse content from published reports in a new brief",
      "Translate PDF handouts into localized DOCX files",
    ],
    faqs: commonFaq("PDF", "Word"),
  },
  {
    slug: "pdf-to-docx",
    from: "PDF",
    to: "DOCX",
    toolHref: "/pdf-to-word",
    toolTitle: "PDF to DOCX Converter",
    useCases: [
      "Extract PDF paragraphs for editing in Microsoft Word",
      "Convert scanned meeting notes into workable DOCX drafts",
      "Rework PDF proposals into new pitches",
    ],
    faqs: commonFaq("PDF", "DOCX"),
  },
  {
    slug: "pdf-to-jpg",
    from: "PDF",
    to: "JPG",
    toolHref: "/pdf-to-jpg",
    toolTitle: "PDF to JPG Converter",
    aliases: ["pdf to image", "pdf to jpeg"],
    useCases: [
      "Post PDF pages to social media as images",
      "Extract PDF figures for a presentation",
      "Preview PDF thumbnails inside a chat message",
    ],
    faqs: commonFaq("PDF", "JPG"),
  },
  {
    slug: "pdf-to-png",
    from: "PDF",
    to: "PNG",
    toolHref: "/pdf-to-png",
    toolTitle: "PDF to PNG Converter",
    useCases: [
      "Export crisp PDF diagrams for web use",
      "Turn contract signatures into PNG snippets",
      "Extract PDF logos with transparent-friendly output",
    ],
    faqs: commonFaq("PDF", "PNG"),
  },
  {
    slug: "pdf-to-excel",
    from: "PDF",
    to: "Excel",
    toolHref: "/pdf-to-excel",
    toolTitle: "PDF to Excel Converter",
    aliases: ["pdf to xlsx", "pdf table to excel"],
    useCases: [
      "Recover tabular data from bank statement PDFs",
      "Pull invoice line items into a working spreadsheet",
      "Turn PDF price lists into filterable Excel tables",
    ],
    faqs: commonFaq("PDF", "Excel"),
  },
  {
    slug: "pdf-to-ppt",
    from: "PDF",
    to: "PowerPoint",
    toolHref: "/pdf-to-ppt",
    toolTitle: "PDF to PowerPoint Converter",
    useCases: [
      "Convert a PDF report back into editable slides",
      "Rework a client deck sent as PDF",
      "Localize keynote content by editing extracted slides",
    ],
    faqs: commonFaq("PDF", "PowerPoint"),
  },
  {
    slug: "pdf-to-pdfa",
    from: "PDF",
    to: "PDF/A",
    toolHref: "/pdf-to-pdfa",
    toolTitle: "PDF Archival Metadata Preparation",
    useCases: [
      "Prepare basic document metadata before archival review",
      "Set a useful title and creator on a PDF archive copy",
      "Organize a PDF before checking PDF/A conformance with a dedicated validator",
    ],
    faqs: commonFaq("PDF", "PDF/A"),
  },
  {
    slug: "email-to-pdf",
    from: "Email",
    to: "PDF",
    toolHref: "/email-to-pdf",
    toolTitle: "Email to PDF Converter",
    useCases: [
      "Preserve important email threads for legal discovery",
      "Attach purchase confirmations to expense reports",
      "Archive newsletters in a searchable PDF binder",
    ],
    faqs: commonFaq("Email", "PDF"),
  },
];

export const converterPairMap: Record<string, ConverterPair> =
  Object.fromEntries(converterPairs.map((p) => [p.slug, p]));

export function getConverterPair(slug?: string): ConverterPair | undefined {
  if (!slug) return undefined;
  return converterPairMap[slug.toLowerCase()];
}
