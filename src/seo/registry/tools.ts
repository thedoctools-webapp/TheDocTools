/**
 * Wave S1 | Canonical tool registry.
 *
 * Single source of truth for every tool in DocTools. Every SEO surface
 * (sitemap, JSON-LD, related-tools, hubs, converter matrix, breadcrumbs,
 * llms.txt) reads from this file. Adding a tool = one entry here.
 *
 * Slugs are immutable — rename via redirect map, never in place. Titles and
 * descriptions follow the DocTools microcopy rules: sentence case, verb-first,
 * no em-dashes, privacy reassurance.
 *
 * NOTE: This ships the first authoritative batch (PDF + Image + top
 * document/data/developer tools). Subsequent waves extend it; the schema is
 * stable and every downstream generator only depends on the exported types.
 */

import type { Category } from "./categories";

export type ToolIntent =
  | "convert"
  | "compress"
  | "edit"
  | "extract"
  | "merge"
  | "split"
  | "organize"
  | "protect"
  | "sign"
  | "analyze"
  | "generate"
  | "transform"
  | "annotate";

export interface Faq {
  q: string;
  /** Plain-text answer. Rendered visibly AND emitted in FAQPage JSON-LD. */
  a: string;
}

export interface HowToStep {
  name: string;
  text: string;
}

/**
 * Phase 4 | Long-form content block.
 *
 * Attached to a tool as `content`. All fields optional so existing entries stay
 * valid; the canonical tool page template renders only the sections present.
 * `contentStatus` tracks lifecycle: seed (registry stub) -> expanded (has hero
 * + benefits + use cases) -> gold (full editorial coverage).
 */
export type ContentStatus = "seed" | "expanded" | "gold";

export interface ToolContent {
  status?: ContentStatus;
  hero?: {
    eyebrow?: string;
    headline?: string;
    subheadline?: string;
    valueProps?: string[];
  };
  benefits?: { title: string; body: string }[];
  features?: { title: string; body: string }[];
  useCases?: { audience: string; scenario: string; outcome: string }[];
  examples?: { title: string; body: string }[];
  bestPractices?: string[];
  tips?: string[];
  warnings?: string[];
  troubleshooting?: { symptom: string; cause: string; fix: string }[];
  privacyNote?: string;
  securityNote?: string;
  accessibilityNote?: string;
  glossaryRefs?: string[];
  expandedFaqs?: Faq[];
  cta?: { primary?: string; secondary?: string };
  author?: string;
  reviewer?: string;
}

export interface Tool {
  id: string;
  /** URL slug; segment after category. */
  slug: string;
  /** Display name; verb-first for actions ("Compress PDF"). */
  name: string;
  /** Visible H1 on the tool page. */
  h1: string;
  /** 40-60 word direct-answer block (feeds LLM/AI Overview extraction). */
  answer: string;
  /** SERP description (150-160 chars). */
  description: string;
  /** Category id from categories.ts. */
  categoryId: Category["id"];
  /** Subcategory id (must belong to category). */
  subcategoryId: string;
  intent: ToolIntent;
  /** Accepted input file extensions (no dot). Empty for pure text/data tools. */
  inputFormats: string[];
  /** Produced output extensions. */
  outputFormats: string[];
  /** Entity ids from entities.ts this tool concerns. */
  entityIds: string[];
  /** Primary keyword; feeds title template + metadata audit. */
  primaryKeyword: string;
  /** Secondary keywords / query variations. */
  secondaryKeywords: string[];
  /** Sibling tool ids for RelatedTools + link-graph. */
  relatedIds: string[];
  /** Workflow ids this tool participates in. */
  workflowIds?: string[];
  /** 3-8 FAQs; drives visible section + FAQPage schema. */
  faqs: Faq[];
  /** 3-5 how-to steps; drives visible section + HowTo schema. */
  howTo: HowToStep[];
  /** ISO date for `dateModified`. Bumped when copy/behavior changes. */
  updatedAt: string;
  /**
   * If true, ships to sitemap with `index,follow`. If false, `noindex` until
   * copy is complete. Never index thin stubs.
   */
  indexable: boolean;
  /** Phase 4 | Optional long-form content block. */
  content?: ToolContent;
}

const t = <T extends Tool>(x: T) => x;

/**
 * Batch 1 | High-traffic PDF + Image converters and organizers.
 * The registry is intentionally curated (not auto-scraped from filenames) so
 * every entry carries publish-quality answer/FAQ/HowTo copy from day one.
 */
export const TOOLS: Tool[] = [
  t({
    id: "compress-pdf",
    slug: "compress-pdf",
    name: "Compress PDF",
    h1: "Compress PDF online",
    answer:
      "Compress PDF reduces the file size of a PDF by re-encoding images and streams while preserving readable quality. DocTools runs the entire compression in your browser, so the file never uploads to a server.",
    description: "Compress PDF files in your browser. Shrink PDFs for email or upload with no signup and no upload to any server.",
    categoryId: "pdf",
    subcategoryId: "pdf-optimize",
    intent: "compress",
    inputFormats: ["pdf"],
    outputFormats: ["pdf"],
    entityIds: ["pdf", "compression"],
    primaryKeyword: "compress pdf",
    secondaryKeywords: ["reduce pdf size", "shrink pdf online", "pdf compressor"],
    relatedIds: ["merge-pdf", "split-pdf", "optimize-pdf", "pdf-to-jpg"],
    workflowIds: ["prepare-pdf-for-email"],
    faqs: [
      { q: "Does the PDF get uploaded to your servers?", a: "No. Compression runs entirely in your browser using WebAssembly. The file never leaves your device." },
      { q: "How much can I compress a PDF?", a: "PDFs with large images typically shrink 40-80%. Text-only PDFs are already small and shrink less." },
      { q: "Will image quality drop?", a: "You choose the compression profile. Higher compression re-encodes embedded images at a lower quality; text remains crisp." },
      { q: "Is there a file size limit?", a: "The practical limit is your device's memory. Modern laptops handle PDFs up to a few hundred megabytes." },
    ],
    howTo: [
      { name: "Choose your PDF", text: "Drag a PDF into the drop zone or click to browse. It stays on your device." },
      { name: "Pick a compression level", text: "Select recommended, high compression, or maximum quality." },
      { name: "Download the compressed PDF", text: "Save the smaller PDF straight from your browser." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
    content: {
      status: "gold",
      hero: {
        eyebrow: "PDF | Optimize",
        headline: "Shrink any PDF without losing readable quality",
        subheadline: "Cut PDF size for email, upload, or archiving. Runs entirely in your browser, so your files never touch our servers.",
        valueProps: [
          "40-80% smaller for image-heavy PDFs",
          "Three quality profiles: balanced, small, or maximum",
          "Batch multiple PDFs in one pass",
          "Files never leave your device",
        ],
      },
      benefits: [
        { title: "Fits inside email limits", body: "Most inboxes cap attachments at 25 MB. Compression brings typical reports under the line in one click." },
        { title: "Faster uploads and downloads", body: "Smaller PDFs move faster over slow connections and free up cloud storage." },
        { title: "Private by design", body: "Compression runs locally in WebAssembly. No file, page, or metadata is ever transmitted." },
      ],
      useCases: [
        { audience: "Legal teams", scenario: "Bundling exhibits into a court filing under the 35 MB e-filing cap", outcome: "Ship the packet in a single upload with no quality complaints." },
        { audience: "Students", scenario: "Emailing a thesis draft with embedded figures", outcome: "Attach directly instead of sharing a cloud link." },
        { audience: "Design agencies", scenario: "Sending client deliverables from a portfolio", outcome: "Preserve print-ready appearance at a fraction of the size." },
      ],
      bestPractices: [
        "Start with the balanced profile; drop to high compression only if you still exceed your target.",
        "Compress once, at the end of your workflow, to avoid stacked quality loss.",
        "For scanned PDFs, run OCR first so the compressed output stays searchable.",
      ],
      warnings: [
        "Very large PDFs (500 MB+) may exceed browser memory on low-end devices.",
        "Signed PDFs will lose their digital signature after re-encoding.",
      ],
      troubleshooting: [
        { symptom: "Output is barely smaller than the input", cause: "The PDF is already optimized or is text-only.", fix: "Text-heavy PDFs compress little; try the extract-pages tool if you only need part of the document." },
        { symptom: "Images look blocky after compression", cause: "Compression profile is too aggressive for the source.", fix: "Re-run with the balanced or maximum-quality profile." },
      ],
      privacyNote: "Every step runs client-side in your browser via WebAssembly. No file, page, or byte is transmitted to DocTools or any third party.",
      accessibilityNote: "The tool is fully keyboard operable; the file drop zone accepts standard file dialogs and announces status changes to screen readers.",
      glossaryRefs: ["pdf", "compression"],
      expandedFaqs: [
        { q: "Does compression affect PDF/A conformance?", a: "Aggressive image re-encoding can invalidate PDF/A. Use the balanced profile and re-validate if you need to preserve conformance." },
        { q: "Can I compress a password-protected PDF?", a: "Unlock it first with the Unlock PDF tool, then compress. Encrypted streams cannot be re-encoded." },
      ],
      cta: { primary: "Compress a PDF now", secondary: "See other PDF optimizers" },
      author: "DocTools Editorial",
      reviewer: "DocTools PDF Engineering",
    },
  }),
  t({
    id: "merge-pdf",
    slug: "merge-pdf",
    name: "Merge PDF",
    h1: "Merge PDF files online",
    answer:
      "Merge PDF combines two or more PDFs into a single document, preserving page order, bookmarks, and formatting. DocTools performs the merge in your browser so nothing uploads.",
    description: "Combine multiple PDFs into one document in your browser. Free, private, no upload, no signup.",
    categoryId: "pdf",
    subcategoryId: "pdf-organize",
    intent: "merge",
    inputFormats: ["pdf"],
    outputFormats: ["pdf"],
    entityIds: ["pdf"],
    primaryKeyword: "merge pdf",
    secondaryKeywords: ["combine pdf", "join pdfs", "pdf merger"],
    relatedIds: ["split-pdf", "organize-pages", "compress-pdf", "extract-pages"],
    faqs: [
      { q: "How many PDFs can I merge at once?", a: "You can merge dozens of PDFs; the limit depends on your device's memory." },
      { q: "Can I reorder pages before merging?", a: "Yes. Drag and drop the file tiles to change order before you export." },
      { q: "Are bookmarks preserved?", a: "Yes. Existing outlines are carried into the merged document where possible." },
    ],
    howTo: [
      { name: "Add your PDFs", text: "Drop the PDFs you want to combine into the drop zone." },
      { name: "Reorder if needed", text: "Drag tiles to set the final page order." },
      { name: "Download the merged PDF", text: "Save the combined document." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
    content: {
      status: "gold",
      hero: {
        eyebrow: "PDF | Organize",
        headline: "Combine PDFs into one clean document",
        subheadline: "Merge contracts, reports, and receipts into a single PDF without uploading. Everything runs in your browser.",
        valueProps: [
          "Reorder pages by drag and drop",
          "Preserves bookmarks and page numbers",
          "Merge dozens of files in one pass",
          "Files never leave your device",
        ],
      },
      benefits: [
        { title: "One attachment instead of many", body: "Send a single, indexed PDF instead of a folder of stray files." },
        { title: "Order you control", body: "Preview and rearrange every input before you export." },
        { title: "No third-party servers", body: "The merge runs in WebAssembly on your device. Nothing is uploaded." },
      ],
      useCases: [
        { audience: "Finance", scenario: "Assembling monthly invoices into a single audit packet", outcome: "Ship one PDF instead of ten." },
        { audience: "HR", scenario: "Combining offer letter, benefits guide, and NDA for a new hire", outcome: "Send one file to countersign." },
        { audience: "Researchers", scenario: "Merging chapter drafts into a single reviewable document", outcome: "Give reviewers a linear read." },
      ],
      bestPractices: [
        "Rename files before merging so the reorder tiles are easy to scan.",
        "Compress large PDFs after merging, not before, to preserve quality.",
      ],
      warnings: [
        "Digital signatures on inputs do not carry into the merged file.",
      ],
      troubleshooting: [
        { symptom: "Pages appear in the wrong order", cause: "Files were dropped in alphabetical order rather than reordered.", fix: "Drag tiles to set the intended order before you export." },
        { symptom: "Merge fails on a large batch", cause: "Browser memory is exhausted.", fix: "Merge in two smaller batches, then combine the results." },
      ],
      privacyNote: "Merging runs client-side in your browser. No PDF, page, or byte is transmitted.",
      accessibilityNote: "Tile reorder is keyboard operable via arrow keys with focused-tile announcements for screen readers.",
      glossaryRefs: ["pdf"],
      expandedFaqs: [
        { q: "Can I merge encrypted PDFs?", a: "Unlock them first with the Unlock PDF tool. Encrypted content streams cannot be re-serialized during merge." },
      ],
      cta: { primary: "Combine PDFs now", secondary: "Try Split PDF" },
      author: "DocTools Editorial",
      reviewer: "DocTools PDF Engineering",
    },
  }),
  t({
    id: "split-pdf",
    slug: "split-pdf",
    name: "Split PDF",
    h1: "Split a PDF online",
    answer:
      "Split PDF divides a document into multiple smaller PDFs by page range, single pages, or bookmark. Splitting happens locally in your browser without any upload.",
    description: "Split PDFs by page range or single pages in your browser. No upload, no signup, fully private.",
    categoryId: "pdf",
    subcategoryId: "pdf-organize",
    intent: "split",
    inputFormats: ["pdf"],
    outputFormats: ["pdf"],
    entityIds: ["pdf"],
    primaryKeyword: "split pdf",
    secondaryKeywords: ["separate pdf pages", "pdf splitter", "extract pdf pages"],
    relatedIds: ["merge-pdf", "extract-pages", "organize-pages", "remove-pages"],
    faqs: [
      { q: "Can I split by bookmarks?", a: "Yes. If the PDF has an outline, you can split at each bookmark automatically." },
      { q: "Do I download a ZIP?", a: "Multi-file splits download as a ZIP; single-range splits download as one PDF." },
    ],
    howTo: [
      { name: "Open the PDF", text: "Drop your PDF into the drop zone." },
      { name: "Choose split mode", text: "Pick page ranges, individual pages, or bookmark splits." },
      { name: "Download the pieces", text: "Save the resulting PDFs (or ZIP)." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
    content: {
      status: "gold",
      hero: {
        eyebrow: "PDF | Organize",
        headline: "Split a PDF the exact way you need",
        subheadline: "Pull out chapters, single pages, or bookmark ranges without uploading. Everything runs locally in your browser.",
        valueProps: ["Split by range, page, or bookmark", "Batch-export as ZIP", "Preserve original quality", "Files never leave your device"],
      },
      benefits: [
        { title: "Precision without a subscription", body: "Extract exactly the pages you need in seconds, free of trial nags." },
        { title: "Bookmark-aware splits", body: "Long PDFs with a table of contents split into logical chapters automatically." },
        { title: "Nothing uploaded", body: "Splitting runs client-side; the source PDF stays on your device." },
      ],
      useCases: [
        { audience: "Legal", scenario: "Extracting a witness statement from a 400-page bundle", outcome: "Share only what the recipient needs." },
        { audience: "Publishers", scenario: "Sending sample chapters to reviewers", outcome: "Ship targeted PDFs without leaking the full book." },
        { audience: "Students", scenario: "Pulling a single lecture from a semester binder", outcome: "Study without scrolling past every other week." },
      ],
      bestPractices: ["Preview the outline before choosing bookmark split.", "Use ranges (e.g. 5-8) rather than individual pages for tidy filenames."],
      warnings: ["Digital signatures do not survive splitting; re-sign after export."],
      troubleshooting: [
        { symptom: "Bookmark split option is greyed out", cause: "The PDF has no outline.", fix: "Fall back to range or single-page split modes." },
      ],
      privacyNote: "Splitting runs locally in WebAssembly. No page is transmitted.",
      accessibilityNote: "All split modes are keyboard reachable with visible focus states.",
      glossaryRefs: ["pdf"],
      cta: { primary: "Split a PDF now", secondary: "Try Merge PDF" },
      author: "DocTools Editorial",
      reviewer: "DocTools PDF Engineering",
    },
  }),
  t({
    id: "pdf-to-word",
    slug: "pdf-to-word",
    name: "PDF to Word",
    h1: "Convert PDF to Word online",
    answer:
      "PDF to Word converts a PDF into an editable Word (DOCX) document, extracting text, tables, and images with layout preserved where possible. Conversion runs in your browser with no upload.",
    description: "Convert PDF files to editable Word documents in your browser. Private, no signup, no upload.",
    categoryId: "pdf",
    subcategoryId: "pdf-convert",
    intent: "convert",
    inputFormats: ["pdf"],
    outputFormats: ["docx"],
    entityIds: ["pdf", "docx"],
    primaryKeyword: "pdf to word",
    secondaryKeywords: ["convert pdf to docx", "pdf to doc converter"],
    relatedIds: ["word-to-pdf", "pdf-to-excel", "pdf-to-ppt", "ocr-pdf"],
    faqs: [
      { q: "Are tables preserved?", a: "Simple tables convert cleanly. Complex nested layouts may need light manual cleanup in Word." },
      { q: "Does it work on scanned PDFs?", a: "Scanned PDFs need OCR first; use the OCR PDF tool to make text selectable, then convert." },
    ],
    howTo: [
      { name: "Choose your PDF", text: "Drop or select the PDF you want to convert." },
      { name: "Convert", text: "Click Convert. The tool extracts text and layout in your browser." },
      { name: "Download the Word file", text: "Save the DOCX and open it in Word or Google Docs." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "word-to-pdf",
    slug: "word-to-pdf",
    name: "Word to PDF",
    h1: "Convert Word to PDF online",
    answer:
      "Word to PDF converts a DOCX or DOC file into a PDF suitable for sharing and printing, preserving fonts, images, and layout. Everything happens locally in your browser.",
    description: "Convert Word documents to PDF in your browser. Fonts and layout preserved, no upload, no signup.",
    categoryId: "document",
    subcategoryId: "document-word",
    intent: "convert",
    inputFormats: ["docx", "doc"],
    outputFormats: ["pdf"],
    entityIds: ["docx", "pdf"],
    primaryKeyword: "word to pdf",
    secondaryKeywords: ["docx to pdf", "convert word to pdf"],
    relatedIds: ["pdf-to-word", "excel-to-pdf", "ppt-to-pdf", "word-to-html"],
    faqs: [
      { q: "Are fonts embedded?", a: "Yes. Standard system fonts embed automatically; custom fonts embed when the DOCX includes them." },
      { q: "Do headers and footers convert?", a: "Yes. Headers, footers, and page numbers carry over into the PDF." },
    ],
    howTo: [
      { name: "Add your Word document", text: "Drop your DOCX or DOC file into the tool." },
      { name: "Convert", text: "Run the conversion locally in your browser." },
      { name: "Download the PDF", text: "Save the resulting PDF." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "pdf-to-jpg",
    slug: "pdf-to-jpg",
    name: "PDF to JPG",
    h1: "Convert PDF to JPG online",
    answer:
      "PDF to JPG renders each PDF page as a JPEG image at your chosen resolution. Rendering runs in your browser and never uploads the source PDF.",
    description: "Convert PDF pages to JPG images in your browser. Adjustable quality, no upload, no signup.",
    categoryId: "pdf",
    subcategoryId: "pdf-convert",
    intent: "convert",
    inputFormats: ["pdf"],
    outputFormats: ["jpg"],
    entityIds: ["pdf", "jpeg"],
    primaryKeyword: "pdf to jpg",
    secondaryKeywords: ["pdf to jpeg", "pdf to image", "convert pdf to jpg"],
    relatedIds: ["jpg-to-pdf", "pdf-to-word", "extract-images-pdf", "png-to-jpg"],
    faqs: [
      { q: "What resolution do I get?", a: "You choose between 72, 150, 300, or 600 DPI depending on print or screen use." },
      { q: "Do I get one JPG or many?", a: "One JPG per page. Multi-page PDFs download as a ZIP." },
    ],
    howTo: [
      { name: "Load the PDF", text: "Drop your PDF into the tool." },
      { name: "Choose resolution", text: "Pick a DPI that matches your target use." },
      { name: "Download the images", text: "Save the JPGs (as a ZIP for multi-page PDFs)." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "jpg-to-pdf",
    slug: "jpg-to-pdf",
    name: "JPG to PDF",
    h1: "Convert JPG to PDF online",
    answer:
      "JPG to PDF combines one or more JPG images into a single PDF document with configurable page size and margins. The tool runs in your browser with no upload.",
    description: "Combine JPG images into a single PDF in your browser. Custom page size, no upload, no signup.",
    categoryId: "pdf",
    subcategoryId: "pdf-convert",
    intent: "convert",
    inputFormats: ["jpg", "jpeg"],
    outputFormats: ["pdf"],
    entityIds: ["jpeg", "pdf"],
    primaryKeyword: "jpg to pdf",
    secondaryKeywords: ["jpeg to pdf", "images to pdf", "photo to pdf"],
    relatedIds: ["pdf-to-jpg", "png-to-jpg", "compress-pdf"],
    faqs: [
      { q: "Can I set page size?", a: "Yes. Choose A4, Letter, or fit-to-image." },
      { q: "Can I reorder images?", a: "Drag image tiles to set final page order before exporting." },
    ],
    howTo: [
      { name: "Add JPG images", text: "Drop your JPGs into the drop zone." },
      { name: "Order and size", text: "Reorder tiles and pick a page size." },
      { name: "Download the PDF", text: "Save the combined PDF." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "png-to-jpg",
    slug: "png-to-jpg",
    name: "PNG to JPG",
    h1: "Convert PNG to JPG online",
    answer:
      "PNG to JPG converts a lossless PNG image into a compressed JPEG, reducing file size for the web. Conversion runs locally in your browser.",
    description: "Convert PNG images to JPG in your browser. Free, private, no upload.",
    categoryId: "image",
    subcategoryId: "image-convert",
    intent: "convert",
    inputFormats: ["png"],
    outputFormats: ["jpg"],
    entityIds: ["png", "jpeg"],
    primaryKeyword: "png to jpg",
    secondaryKeywords: ["png to jpeg", "convert png to jpg"],
    relatedIds: ["jpg-to-png", "png-to-webp", "png-compressor", "jpg-compressor"],
    faqs: [
      { q: "What happens to transparency?", a: "JPG does not support transparency. Transparent pixels flatten onto a solid background you choose." },
      { q: "Is the conversion lossy?", a: "Yes. JPEG uses lossy compression; pick your quality level in the tool." },
    ],
    howTo: [
      { name: "Add a PNG", text: "Drop or select your PNG file." },
      { name: "Set quality", text: "Pick JPEG quality (higher = larger file)." },
      { name: "Download the JPG", text: "Save your JPG image." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "jpg-to-png",
    slug: "jpg-to-png",
    name: "JPG to PNG",
    h1: "Convert JPG to PNG online",
    answer:
      "JPG to PNG converts a compressed JPEG into a lossless PNG image, ideal when you need a transparency-capable format. All processing runs in your browser.",
    description: "Convert JPG images to PNG in your browser. Lossless, no upload, no signup.",
    categoryId: "image",
    subcategoryId: "image-convert",
    intent: "convert",
    inputFormats: ["jpg", "jpeg"],
    outputFormats: ["png"],
    entityIds: ["jpeg", "png"],
    primaryKeyword: "jpg to png",
    secondaryKeywords: ["jpeg to png", "convert jpg to png"],
    relatedIds: ["png-to-jpg", "jpg-to-webp", "png-compressor"],
    faqs: [
      { q: "Will the PNG be higher quality than the JPG?", a: "The PNG will be lossless, but it cannot recover detail already lost by JPEG compression." },
      { q: "Why is the PNG larger?", a: "PNG uses lossless compression, which is typically larger than lossy JPEG." },
    ],
    howTo: [
      { name: "Add a JPG", text: "Drop or select your JPG file." },
      { name: "Convert", text: "Run the conversion in your browser." },
      { name: "Download the PNG", text: "Save your PNG image." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "png-to-webp",
    slug: "png-to-webp",
    name: "PNG to WebP",
    h1: "Convert PNG to WebP online",
    answer:
      "PNG to WebP converts PNG images to Google's WebP format, typically 25-35% smaller at the same visual quality, ideal for the web. The tool runs locally in your browser.",
    description: "Convert PNG images to WebP in your browser. Smaller files for the web, no upload, no signup.",
    categoryId: "image",
    subcategoryId: "image-convert",
    intent: "convert",
    inputFormats: ["png"],
    outputFormats: ["webp"],
    entityIds: ["png", "webp"],
    primaryKeyword: "png to webp",
    secondaryKeywords: ["convert png to webp"],
    relatedIds: ["webp-to-png", "jpg-to-webp", "png-compressor"],
    faqs: [
      { q: "Is WebP supported everywhere?", a: "Yes. Every major modern browser supports WebP." },
      { q: "Does transparency survive?", a: "Yes. WebP supports alpha transparency just like PNG." },
    ],
    howTo: [
      { name: "Add a PNG", text: "Drop or select your PNG file." },
      { name: "Convert", text: "Run the WebP encode in your browser." },
      { name: "Download the WebP", text: "Save your WebP image." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "webp-to-png",
    slug: "webp-to-png",
    name: "WebP to PNG",
    h1: "Convert WebP to PNG online",
    answer:
      "WebP to PNG converts WebP images into PNGs, useful when a downstream tool requires the older PNG format. Conversion runs in your browser.",
    description: "Convert WebP images to PNG in your browser. Free, private, no upload.",
    categoryId: "image",
    subcategoryId: "image-convert",
    intent: "convert",
    inputFormats: ["webp"],
    outputFormats: ["png"],
    entityIds: ["webp", "png"],
    primaryKeyword: "webp to png",
    secondaryKeywords: ["convert webp to png"],
    relatedIds: ["png-to-webp", "webp-to-jpg", "webp-compressor"],
    faqs: [
      { q: "Is quality preserved?", a: "PNG is lossless, so no additional quality loss is introduced by this conversion." },
    ],
    howTo: [
      { name: "Add a WebP", text: "Drop or select your WebP file." },
      { name: "Convert", text: "Run the conversion in your browser." },
      { name: "Download the PNG", text: "Save your PNG image." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "heic-to-jpg",
    slug: "heic-to-jpg",
    name: "HEIC to JPG",
    h1: "Convert HEIC to JPG online",
    answer:
      "HEIC to JPG converts Apple's HEIC photos into universally compatible JPG images. Everything runs in your browser, so photos never leave your device.",
    description: "Convert iPhone HEIC photos to JPG in your browser. No upload, no signup, fully private.",
    categoryId: "image",
    subcategoryId: "image-convert",
    intent: "convert",
    inputFormats: ["heic", "heif"],
    outputFormats: ["jpg"],
    entityIds: ["heic", "jpeg"],
    primaryKeyword: "heic to jpg",
    secondaryKeywords: ["convert heic to jpg", "iphone heic to jpg", "heic to jpeg"],
    relatedIds: ["heic-to-png", "jpg-compressor", "png-to-jpg"],
    faqs: [
      { q: "Do I keep EXIF metadata?", a: "Yes. Camera EXIF (date, camera model, GPS) carries over unless you strip it." },
      { q: "Can I batch convert?", a: "Yes. Drop multiple HEIC files and download the JPGs as a ZIP." },
    ],
    howTo: [
      { name: "Add HEIC photos", text: "Drop iPhone HEIC files into the tool." },
      { name: "Set JPEG quality", text: "Pick your target quality." },
      { name: "Download the JPGs", text: "Save the converted images." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "image-resizer",
    slug: "image-resizer",
    name: "Image resizer",
    h1: "Resize images online",
    answer:
      "Image resizer changes the pixel dimensions of an image while keeping aspect ratio and quality under control. It runs entirely in your browser without uploading the file.",
    description: "Resize images (JPG, PNG, WebP) to any dimension in your browser. No upload, no signup.",
    categoryId: "image",
    subcategoryId: "image-edit",
    intent: "transform",
    inputFormats: ["jpg", "jpeg", "png", "webp"],
    outputFormats: ["jpg", "png", "webp"],
    entityIds: ["jpeg", "png", "webp"],
    primaryKeyword: "resize image",
    secondaryKeywords: ["image resizer", "resize photo", "change image size"],
    relatedIds: ["image-cropper", "image-compressor", "image-rotator"],
    faqs: [
      { q: "Can I keep aspect ratio?", a: "Yes. Lock the aspect ratio to prevent distortion when resizing." },
      { q: "Which formats are supported?", a: "JPG, PNG, and WebP inputs; you can export to any of the three." },
    ],
    howTo: [
      { name: "Add an image", text: "Drop or select your image file." },
      { name: "Set dimensions", text: "Enter target width or height (aspect ratio locks by default)." },
      { name: "Download the resized image", text: "Save the result." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "image-compressor",
    slug: "image-compressor",
    name: "Image compressor",
    h1: "Compress images online",
    answer:
      "Image compressor reduces the byte size of JPG, PNG, and WebP images while preserving visual quality. Compression runs locally in your browser with no upload.",
    description: "Compress JPG, PNG, and WebP images in your browser. Smaller files, no upload, no signup.",
    categoryId: "image",
    subcategoryId: "image-compress",
    intent: "compress",
    inputFormats: ["jpg", "jpeg", "png", "webp"],
    outputFormats: ["jpg", "png", "webp"],
    entityIds: ["jpeg", "png", "webp", "compression"],
    primaryKeyword: "compress image",
    secondaryKeywords: ["image compressor", "reduce image size", "shrink image"],
    relatedIds: ["jpg-compressor", "png-compressor", "webp-compressor", "image-resizer"],
    faqs: [
      { q: "Lossy or lossless?", a: "You choose. Lossy gives the smallest files; lossless preserves every pixel." },
      { q: "Is a ZIP available for batches?", a: "Yes. Multi-file compressions download as a ZIP archive." },
    ],
    howTo: [
      { name: "Add your images", text: "Drop one or more images into the tool." },
      { name: "Choose compression", text: "Select lossy quality or lossless mode." },
      { name: "Download the results", text: "Save individual files or a ZIP." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "csv-to-excel",
    slug: "csv-to-excel",
    name: "CSV to Excel",
    h1: "Convert CSV to Excel online",
    answer:
      "CSV to Excel converts a CSV file into an XLSX workbook with correct data types, delimiters, and encoding. Conversion runs in your browser and never uploads your data.",
    description: "Convert CSV data to Excel XLSX in your browser. Handles UTF-8 and custom delimiters. No upload.",
    categoryId: "data",
    subcategoryId: "data-convert",
    intent: "convert",
    inputFormats: ["csv"],
    outputFormats: ["xlsx"],
    entityIds: ["csv", "xlsx"],
    primaryKeyword: "csv to excel",
    secondaryKeywords: ["convert csv to xlsx", "csv to xls"],
    relatedIds: ["excel-to-csv", "json-to-excel", "excel-to-json"],
    faqs: [
      { q: "Are delimiters detected automatically?", a: "Yes. Common delimiters (comma, semicolon, tab, pipe) are auto-detected; you can override." },
      { q: "Does UTF-8 with BOM work?", a: "Yes. Non-ASCII characters and BOM markers are handled correctly." },
    ],
    howTo: [
      { name: "Add a CSV", text: "Drop your CSV file." },
      { name: "Confirm delimiter", text: "Adjust the detected delimiter if needed." },
      { name: "Download the XLSX", text: "Save the Excel workbook." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "excel-to-csv",
    slug: "excel-to-csv",
    name: "Excel to CSV",
    h1: "Convert Excel to CSV online",
    answer:
      "Excel to CSV exports an XLSX worksheet as a CSV file with configurable delimiter and encoding. Everything runs locally in your browser.",
    description: "Convert Excel worksheets to CSV in your browser. Choose delimiter and encoding. No upload.",
    categoryId: "data",
    subcategoryId: "data-convert",
    intent: "convert",
    inputFormats: ["xlsx", "xls"],
    outputFormats: ["csv"],
    entityIds: ["xlsx", "csv"],
    primaryKeyword: "excel to csv",
    secondaryKeywords: ["convert excel to csv", "xlsx to csv"],
    relatedIds: ["csv-to-excel", "excel-to-json", "json-to-excel"],
    faqs: [
      { q: "Which sheet is exported?", a: "The active sheet by default; choose another sheet in the tool." },
    ],
    howTo: [
      { name: "Add an Excel file", text: "Drop your XLSX or XLS file." },
      { name: "Pick a sheet and delimiter", text: "Choose the sheet and CSV delimiter." },
      { name: "Download the CSV", text: "Save the resulting CSV." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "json-to-excel",
    slug: "json-to-excel",
    name: "JSON to Excel",
    h1: "Convert JSON to Excel online",
    answer:
      "JSON to Excel converts JSON arrays or objects into an XLSX workbook with rows, columns, and correct data types. The tool runs in your browser with no upload.",
    description: "Convert JSON to Excel XLSX in your browser. Nested arrays flatten intelligently. No upload.",
    categoryId: "data",
    subcategoryId: "data-convert",
    intent: "convert",
    inputFormats: ["json"],
    outputFormats: ["xlsx"],
    entityIds: ["json", "xlsx"],
    primaryKeyword: "json to excel",
    secondaryKeywords: ["convert json to xlsx"],
    relatedIds: ["excel-to-json", "csv-to-excel", "excel-to-csv"],
    faqs: [
      { q: "Are nested objects flattened?", a: "Yes. Nested objects flatten to dot-notation columns unless you export as raw." },
    ],
    howTo: [
      { name: "Paste or upload JSON", text: "Provide the JSON payload." },
      { name: "Preview the sheet", text: "Confirm rows and columns look right." },
      { name: "Download the XLSX", text: "Save the Excel workbook." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
  t({
    id: "ocr-pdf",
    slug: "ocr-pdf",
    name: "OCR PDF",
    h1: "OCR a PDF online",
    answer:
      "OCR PDF applies optical character recognition to a scanned PDF, making the text searchable and selectable. Recognition runs in your browser using WebAssembly.",
    description: "Make scanned PDFs searchable with OCR in your browser. No upload, no signup, fully private.",
    categoryId: "pdf",
    subcategoryId: "pdf-edit",
    intent: "extract",
    inputFormats: ["pdf"],
    outputFormats: ["pdf"],
    entityIds: ["pdf", "ocr"],
    primaryKeyword: "ocr pdf",
    secondaryKeywords: ["searchable pdf", "pdf ocr online", "extract text from pdf"],
    relatedIds: ["pdf-to-word", "extract-images-pdf", "compress-pdf"],
    faqs: [
      { q: "Which languages are supported?", a: "The default English model covers Latin-script languages; more languages can be added on demand." },
      { q: "Does OCR change the visual layout?", a: "No. The tool overlays a text layer beneath the original image so appearance is preserved." },
    ],
    howTo: [
      { name: "Upload the scanned PDF", text: "Drop your scanned PDF into the tool." },
      { name: "Run OCR", text: "Wait for recognition to complete locally in your browser." },
      { name: "Download the searchable PDF", text: "Save the OCR'd PDF." },
    ],
    updatedAt: "2026-07-09",
    indexable: true,
  }),
];

/** Fast lookup by id. */
export const TOOL_MAP: Record<string, Tool> = Object.fromEntries(TOOLS.map((t) => [t.id, t]));

export const findTool = (id: string) => TOOL_MAP[id];

export const toolsByCategory = (categoryId: string) =>
  TOOLS.filter((t) => t.categoryId === categoryId);

export const toolsBySubcategory = (categoryId: string, subcategoryId: string) =>
  TOOLS.filter((t) => t.categoryId === categoryId && t.subcategoryId === subcategoryId);

/** Canonical URL for a tool: /tools/{category}/{tool-slug}. */
export const toolUrl = (tool: Tool) => `/tools/${tool.categoryId}/${tool.slug}`;
