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
import { url } from "../urls";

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

export interface ToolHero {
  eyebrow?: string;
  headline?: string;
  subheadline?: string;
  valueProps?: string[];
}

export interface TitledBody {
  title: string;
  body: string;
}

export interface UseCase {
  audience: string;
  scenario: string;
  outcome: string;
}

/**
 * A troubleshooting entry. Fields are locked to `symptom` / `cause` / `fix`.
 * Stray keys (for example `problem`) will fail the type check at the
 * registry call site because `t()` below is non-generic and TypeScript
 * enforces excess-property checks on the `content` literal.
 */
export interface TroubleshootingEntry {
  symptom: string;
  cause: string;
  fix: string;
}

export interface ToolCta {
  primary?: string;
  secondary?: string;
}

export interface ToolContent {
  status?: ContentStatus;
  hero?: ToolHero;
  benefits?: TitledBody[];
  features?: TitledBody[];
  useCases?: UseCase[];
  examples?: TitledBody[];
  bestPractices?: string[];
  tips?: string[];
  warnings?: string[];
  troubleshooting?: TroubleshootingEntry[];
  privacyNote?: string;
  securityNote?: string;
  accessibilityNote?: string;
  glossaryRefs?: string[];
  expandedFaqs?: Faq[];
  cta?: ToolCta;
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

/**
 * Registry entry constructor. Deliberately non-generic so TypeScript's
 * excess-property checks catch stray keys on the literal at every call
 * site (regression guard for the `troubleshooting.problem` typo).
 */
const t = (x: Tool): Tool => x;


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
      "Compress PDF reduces file size by rebuilding each page as a compressed JPEG image. Page count and visible appearance are retained, but text is no longer searchable and forms, links, bookmarks, metadata, and vector detail are not preserved. Processing happens in the browser.",
    description: "Compress PDF pages as JPEG images in your browser. Text and forms are flattened; if the output is larger, the original is kept.",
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
      { q: "Does the PDF get uploaded to your servers?", a: "No. Compression runs entirely in your browser. The file never leaves your device." },
      { q: "How does compression change my PDF?", a: "Every page becomes a JPEG image. Text is no longer searchable, and forms, links, bookmarks, metadata, and vector detail are not retained." },
      { q: "What if the compressed version is larger?", a: "The original PDF is kept unchanged when the rebuilt file is not smaller." },
      { q: "Can I compress a password-protected or signed PDF?", a: "Unlock a password-protected PDF first. PDFs with saved signature or certification data are refused because rebuilding pages would invalidate them." },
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
        headline: "Reduce PDF file size with image-based compression",
        subheadline: "Rebuild PDF pages as compressed images for smaller files. Text becomes unsearchable and interactive content is flattened; processing stays in your browser.",
        valueProps: [
          "JPEG page compression with three quality profiles",
          "Original preserved if the output would be larger",
          "Batch multiple PDFs in one pass",
          "Files never leave your device",
        ],
      },
      benefits: [
        { title: "Reduce image-heavy files", body: "JPEG re-encoding can reduce image-heavy PDFs; text-heavy files may not shrink." },
        { title: "Choose output quality", body: "Use Web, Balanced, or Print presets to trade visual detail for a smaller file." },
        { title: "Private by design", body: "Compression runs locally in your browser. Your file is not uploaded." },
      ],
      useCases: [
        { audience: "Legal teams", scenario: "Bundling exhibits into a court filing under the 35 MB e-filing cap", outcome: "Check the compressed file size and visual detail before filing." },
        { audience: "Students", scenario: "Emailing a thesis draft with embedded figures", outcome: "Review page clarity and text searchability before sharing." },
        { audience: "Design agencies", scenario: "Sending client deliverables from a portfolio", outcome: "Choose a quality preset and inspect the image-based output before delivery." },
      ],
      bestPractices: [
        "Start with Balanced, then check the resulting size and page detail.",
        "Save a searchable source copy; output pages are rasterized and no longer contain selectable text.",
        "Run OCR on the compressed file afterward if you need searchable text, and verify its recognition quality.",
      ],
      warnings: [
        "The output is rasterized: selectable text, form fields, links, bookmarks, metadata, vector detail, and document structure are not retained.",
        "Password-protected and signed or certified PDFs are not accepted.",
      ],
      troubleshooting: [
        { symptom: "Output is barely smaller than the input", cause: "The PDF is already optimized or is text-only.", fix: "Text-heavy PDFs compress little; try the extract-pages tool if you only need part of the document." },
        { symptom: "Images look blocky after compression", cause: "Compression profile is too aggressive for the source.", fix: "Re-run with the balanced or maximum-quality profile." },
      ],
      privacyNote: "Every step runs client-side in your browser. No file, page, or byte is transmitted to DocTools or any third party.",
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
      expandedFaqs: [
        { q: "Is there a page limit?", a: "There is no hard limit. Very large PDFs (500+ pages) may take a few extra seconds because the split runs entirely on your device." },
        { q: "Are bookmarks preserved in each output?", a: "Yes. Each split output keeps the bookmarks that point to pages inside its range; orphan bookmarks are dropped automatically." },
        { q: "Can I split into equal chunks?", a: "Yes. Choose the fixed-size split mode and set a page count per file (for example every 10 pages)." },
        { q: "Does splitting reduce file size?", a: "Each output only carries its own pages and referenced resources, so most splits are smaller than a proportional slice of the original." },
      ],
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "PDF | Convert",
        headline: "Turn any PDF into an editable Word file",
        subheadline: "Extract text, tables, and images into a clean DOCX in your browser. No upload, no signup.",
        valueProps: ["Preserves layout where possible", "Editable tables and lists", "Batch multiple PDFs", "Files never leave your device"],
      },
      benefits: [
        { title: "Edit instead of retype", body: "Turn a locked PDF into a working DOCX in one click, ready for Word or Google Docs." },
        { title: "Layout that survives", body: "Fonts, tables, and images carry across so you cleanup less and write more." },
        { title: "Private by default", body: "Extraction runs on-device, so confidential drafts never touch a third-party server." },
      ],
      useCases: [
        { audience: "Consultants", scenario: "Reworking a client proposal received as a locked PDF", outcome: "Rewrite sections without rebuilding from scratch." },
        { audience: "Academics", scenario: "Extracting a bibliography from a research paper", outcome: "Move citations into a reference manager in minutes." },
        { audience: "Recruiters", scenario: "Converting incoming resumes to DOCX for the ATS", outcome: "Feed applicant tracking with editable copies." },
      ],
      bestPractices: ["Run OCR first if the PDF is scanned.", "Expect light cleanup on complex multi-column layouts."],
      warnings: ["Highly designed PDFs (magazines, flyers) may reflow imperfectly."],
      troubleshooting: [
        { symptom: "Output is blank", cause: "PDF contains only images without a text layer.", fix: "Run OCR PDF first, then convert." },
      ],
      privacyNote: "Extraction runs locally in your browser. No PDF is uploaded.",
      accessibilityNote: "Drop zone and controls are fully keyboard operable.",
      glossaryRefs: ["pdf", "docx"],
      expandedFaqs: [
        { q: "Which Word versions can open the output?", a: "The DOCX output opens in Microsoft Word 2007 and later, LibreOffice, Google Docs, and Pages." },
        { q: "Are fonts embedded?", a: "Standard fonts are mapped to their DOCX equivalents. Uncommon fonts fall back to the closest available typeface on the reader's system." },
        { q: "Will hyperlinks survive?", a: "Yes. Text and image hyperlinks are preserved and remain clickable in Word." },
        { q: "Can I convert multiple PDFs at once?", a: "Yes. Drop several PDFs and the tool converts them in sequence, giving you one DOCX per input." },
      ],
      cta: { primary: "Convert a PDF to Word now", secondary: "Try Word to PDF" },
      author: "DocTools Editorial",
      reviewer: "DocTools PDF Engineering",
    },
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "Document | Convert",
        headline: "Turn Word documents into share-ready PDFs",
        subheadline: "Convert DOCX or DOC into a print-ready PDF in your browser without opening Word.",
        valueProps: ["Fonts and layout preserved", "Headers, footers, page numbers intact", "Batch multiple documents", "Files never leave your device"],
      },
      benefits: [
        { title: "Consistent everywhere", body: "PDFs look identical on every device, unlike a Word file passed around a team." },
        { title: "No Office required", body: "Convert on any machine without a paid Microsoft license." },
        { title: "Private by design", body: "Conversion runs locally so contracts, offers, and drafts stay on your device." },
      ],
      useCases: [
        { audience: "Sales", scenario: "Locking a proposal before sending to a prospect", outcome: "Ship a polished PDF a client cannot accidentally edit." },
        { audience: "Legal", scenario: "Producing a signed-ready contract", outcome: "PDF format is universally accepted by e-sign platforms." },
        { audience: "Job seekers", scenario: "Exporting a resume to PDF for an ATS", outcome: "Fonts survive the applicant tracking upload." },
      ],
      bestPractices: ["Embed non-standard fonts in the DOCX before converting.", "Convert once at the final draft to keep review comments out of the PDF."],
      warnings: ["Tracked changes and comments carry over unless resolved first."],
      troubleshooting: [
        { symptom: "Fonts look wrong in the PDF", cause: "A custom font was not embedded in the DOCX.", fix: "Embed the font in Word before exporting, or substitute a system font." },
      ],
      privacyNote: "Conversion runs locally in your browser. Nothing is uploaded.",
      accessibilityNote: "Fully keyboard operable with screen-reader status announcements.",
      glossaryRefs: ["docx", "pdf"],
      expandedFaqs: [
        { q: "Do formulas and equations render?", a: "Yes. Word equations and OMML formulas are rasterized into vector paths so they display sharply at any zoom." },
        { q: "Are comments and tracked changes included?", a: "By default comments and tracked changes are hidden. Toggle the option to keep them visible in the exported PDF." },
        { q: "Is the output PDF/A compliant?", a: "No. This tool creates a standard PDF and does not create or certify an ISO PDF/A file." },
        { q: "Can I password protect the PDF?", a: "Yes. Set an open password before export, or use the Protect PDF tool after conversion." },
      ],
      cta: { primary: "Convert a Word file now", secondary: "Try PDF to Word" },
      author: "DocTools Editorial",
      reviewer: "DocTools Document Engineering",
    },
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "PDF | Convert",
        headline: "Turn every PDF page into a crisp JPG",
        subheadline: "Render pages at the resolution you need for the web, slides, or print. Runs locally in your browser.",
        valueProps: ["72, 150, 300, or 600 DPI presets", "Batch export as ZIP", "Preserves colors accurately", "Files never leave your device"],
      },
      benefits: [
        { title: "Right size for the job", body: "Pick a DPI that matches your target so you never ship images too small or too heavy." },
        { title: "Perfect for slides and social", body: "Drop PDF pages into Keynote, LinkedIn, or a report deck without extra tooling." },
        { title: "Private rendering", body: "The tool rasterizes locally so the source PDF never uploads." },
      ],
      useCases: [
        { audience: "Marketers", scenario: "Repurposing a whitepaper cover as social art", outcome: "One JPG at 1200x630 ready to post." },
        { audience: "Print shops", scenario: "Delivering camera-ready page images", outcome: "Ship 600 DPI JPGs to the press." },
        { audience: "Reviewers", scenario: "Sharing a single PDF page in chat", outcome: "Send a JPG instead of a full attachment." },
      ],
      bestPractices: ["Use 150 DPI for screen, 300 DPI for print, 600 DPI for pre-press.", "Compress the JPGs after export if you need smaller files."],
      warnings: ["Very high DPI on large PDFs can exhaust browser memory."],
      troubleshooting: [
        { symptom: "JPGs look blurry", cause: "DPI was set too low for the target medium.", fix: "Re-render at 300 or 600 DPI." },
      ],
      privacyNote: "Rendering runs client-side in your browser. Nothing is uploaded.",
      accessibilityNote: "DPI presets are radio-group controls with keyboard support.",
      glossaryRefs: ["pdf", "jpeg"],
      expandedFaqs: [
        { q: "What resolution are the JPGs?", a: "Default output is 150 DPI, balancing quality and file size. Switch to 300 DPI for print-ready extracts." },
        { q: "Can I export a page range?", a: "Yes. Enter a range like 3-8 to skip covers and appendices." },
        { q: "Are images extracted individually or is each page rendered?", a: "Each page is rendered as a JPG, including text, vector shapes, and embedded images composited together." },
        { q: "How are multi-page results delivered?", a: "Multi-page PDFs download as a ZIP with one JPG per page, named sequentially." },
      ],
      cta: { primary: "Convert a PDF now", secondary: "Try JPG to PDF" },
      author: "DocTools Editorial",
      reviewer: "DocTools PDF Engineering",
    },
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "PDF | Convert",
        headline: "Turn photos and scans into a single PDF",
        subheadline: "Combine JPGs into one PDF in your browser with control over page size, orientation, and order.",
        valueProps: ["Drag to reorder pages", "A4, Letter, or fit-to-image", "Batch dozens at once", "Files never leave your device"],
      },
      benefits: [
        { title: "Share as one file", body: "Bundle receipts, IDs, or photo sets into one PDF instead of a messy folder of images." },
        { title: "Print-ready output", body: "Choose standard page sizes so the PDF prints cleanly on any office printer." },
        { title: "Private by design", body: "PDF assembly runs locally, so sensitive scans never touch a server." },
      ],
      useCases: [
        { audience: "Finance teams", scenario: "Packaging expense receipts for an approval", outcome: "A single PDF attachment instead of ten images." },
        { audience: "Students", scenario: "Submitting handwritten homework scans", outcome: "One clean PDF for the LMS upload." },
        { audience: "Real estate", scenario: "Combining property photos for a listing brief", outcome: "Shareable PDF ready to email." },
      ],
      bestPractices: ["Rotate images to portrait before adding to keep pages upright.", "Pick fit-to-image for mixed aspect ratios to avoid margins."],
      warnings: ["Very large photos increase PDF size fast; compress JPGs first if the result must fit an email limit."],
      troubleshooting: [
        { symptom: "Pages appear rotated", cause: "Camera EXIF orientation not applied.", fix: "Rotate the source JPG or toggle the auto-rotate option in the tool." },
      ],
      privacyNote: "Assembly runs locally in your browser. Photos never leave your device.",
      accessibilityNote: "Reordering supports keyboard drag with arrow-key nudges and screen-reader announcements.",
      glossaryRefs: ["jpeg", "pdf"],
      expandedFaqs: [
        { q: "Can I reorder pages before export?", a: "Yes. Drag thumbnails to reorder, or use keyboard arrows for accessible reordering." },
        { q: "What page size does the PDF use?", a: "Choose A4, US Letter, or Fit-to-image. Fit-to-image sizes each page to the JPG's native dimensions." },
        { q: "Are margins configurable?", a: "Yes. Set uniform or per-side margins in the options panel; defaults are 0 for edge-to-edge output." },
        { q: "Is there a JPG count limit?", a: "There is no hard cap. Very large batches are throttled to keep the tab responsive." },
      ],
      cta: { primary: "Build a PDF now", secondary: "Try PDF to JPG" },
      author: "DocTools Editorial",
      reviewer: "DocTools PDF Engineering",
    },
  }),
  t({
    id: "png-to-jpg",
    slug: "png-to-jpg",
    name: "PNG to JPG",
    h1: "Convert PNG to JPG online",
    answer:
      "PNG to JPG saves a PNG picture as a JPG with the quality you choose. Photos usually come out much smaller; see-through areas are laid over a colour you pick. Conversion runs locally in your browser.",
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "Image | Convert",
        headline: "Convert PNG to JPG for lighter web delivery",
        subheadline: "Save a PNG as a JPG in your browser with the quality you choose. Photos usually come out much smaller.",
        valueProps: ["JPG quality from 1 to 100", "See-through areas laid over a colour you choose", "Up to 20 pictures at once", "Files never leave your device"],
      },
      benefits: [
        { title: "Smaller downloads", body: "JPG gives up some detail to save space, so photos usually shrink a lot. The result shows the size before and after." },
        { title: "Universal compatibility", body: "Every browser, email client, and CMS accepts JPG without special handling." },
        { title: "Local by default", body: "Conversion runs in the browser, so images never touch a server." },
      ],
      useCases: [
        { audience: "E-commerce", scenario: "Preparing product screenshots for a storefront", outcome: "Faster catalog pages with less bandwidth." },
        { audience: "Marketing", scenario: "Emailing hero mockups to a client", outcome: "Attachments that arrive without inbox limits." },
        { audience: "Developers", scenario: "Optimizing static-site image assets", outcome: "Better LCP without a build-time toolchain." },
      ],
      bestPractices: ["Use quality 80 as a safe default for photos.", "Pick a background color that matches the destination page for flattened transparency."],
      warnings: ["JPG is lossy; keep the original PNG if you may need to re-edit."],
      troubleshooting: [
        { symptom: "Halo around transparent edges", cause: "Transparency was flattened onto white.", fix: "Choose a background matching the destination page or keep PNG." },
      ],
      privacyNote: "Conversion runs locally in your browser. Nothing is uploaded.",
      accessibilityNote: "Quality and background colour are labelled fields you can type into with the keyboard.",
      glossaryRefs: ["png", "jpeg"],
      expandedFaqs: [
        { q: "What happens to PNG transparency?", a: "JPG has no alpha channel, so transparent pixels are flattened against a background color you choose (white by default)." },
        { q: "Can I set the JPG quality?", a: "Yes. Type a quality from 1 to 100. Higher keeps more detail and makes a larger file; JPG always loses some detail, even at 100." },
        { q: "Are camera details kept?", a: "No. Details stored in the PNG, such as text notes or colour profiles, are not copied to the JPG." },
        { q: "Can I batch convert multiple PNGs?", a: "Yes. Add up to 20 PNGs at once; the ZIP holds each one under its own name with a .jpg ending." },
      ],
      cta: { primary: "Convert a PNG now", secondary: "Try JPG to PNG" },
      author: "DocTools Editorial",
      reviewer: "DocTools Image Engineering",
    },
  }),
  t({
    id: "jpg-to-png",
    slug: "jpg-to-png",
    name: "JPG to PNG",
    h1: "Convert JPG to PNG online",
    answer:
      "JPG to PNG saves a JPG picture as a PNG, which stores every pixel exactly as it looks now. It does not bring back detail the JPG lost and the file is usually larger. All processing runs in your browser.",
    description: "Convert JPG images to PNG in your browser. No upload, no signup.",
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "Image | Convert",
        headline: "Convert JPG to PNG when you need lossless output",
        subheadline: "Save JPGs as PNGs in your browser. Each pixel is stored exactly as it looks now, ready for editing.",
        valueProps: ["PNG stores each pixel exactly", "Sideways photos are saved upright", "Up to 20 pictures at once", "Files never leave your device"],
      },
      benefits: [
        { title: "Editable without further loss", body: "PNG stops accumulating JPEG artifacts, so downstream edits stay clean." },
        { title: "Ready for an editor", body: "PNG can hold see-through areas, so you can cut out a background in an image editor afterwards. This tool does not remove backgrounds itself." },
        { title: "Private conversion", body: "Everything runs in the browser, so working files stay on your device." },
      ],
      useCases: [
        { audience: "Designers", scenario: "Prepping a JPG asset for edits in Figma or Photoshop", outcome: "A clean PNG ready for masking." },
        { audience: "Developers", scenario: "Standardizing icons on PNG for a component library", outcome: "One consistent format across the design system." },
        { audience: "Content teams", scenario: "Reworking a JPG logo onto a transparent background", outcome: "PNG output that composites cleanly." },
      ],
      bestPractices: ["Do not expect PNG to recover detail lost by prior JPEG compression.", "Resize once at final dimensions to keep files small."],
      warnings: ["PNGs of photographic content can be much larger than the source JPG."],
      troubleshooting: [
        { symptom: "PNG is huge", cause: "Photographic content does not compress well as PNG.", fix: "Keep photos as JPG or WebP; use PNG for graphics." },
      ],
      privacyNote: "Conversion runs locally in your browser. Nothing is uploaded.",
      accessibilityNote: "All controls are keyboard operable with focus indicators.",
      glossaryRefs: ["jpeg", "png"],
      expandedFaqs: [
        { q: "Will the file be larger?", a: "Yes, usually much larger. PNG stores every pixel exactly, and photos do not pack well that way. The result shows both sizes." },
        { q: "Can I make the background transparent?", a: "Not with this tool. A JPG has no see-through areas, so the PNG has none either. Use Remove Background for that." },
        { q: "Does converting improve quality?", a: "No. JPG artifacts already baked in are preserved. Convert to PNG when you need lossless editing, not to recover lost detail." },
        { q: "What bit depth does the output use?", a: "8 bits per channel, the same as the JPG." },
      ],
      cta: { primary: "Convert a JPG now", secondary: "Try PNG to JPG" },
      author: "DocTools Editorial",
      reviewer: "DocTools Image Engineering",
    },
  }),
  t({
    id: "png-to-webp",
    slug: "png-to-webp",
    name: "PNG to WebP",
    h1: "Convert PNG to WebP online",
    answer:
      "PNG to WebP saves PNG pictures in the WebP format with the quality you choose, keeping see-through areas. Photos usually come out smaller; the result shows both sizes. The tool runs locally in your browser.",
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "Image | Convert",
        headline: "Ship smaller images without sacrificing quality",
        subheadline: "Save PNGs as WebP in your browser with the quality you choose, keeping see-through areas.",
        valueProps: ["Quality from 1 to 100", "See-through areas kept", "Up to 20 pictures at once", "Files never leave your device"],
      },
      benefits: [
        { title: "Faster pages, higher rankings", body: "Smaller images improve LCP and Core Web Vitals, which improves search visibility." },
        { title: "Modern format, universal support", body: "Every major browser now supports WebP, so you can drop the PNG fallback for most projects." },
        { title: "Private conversion", body: "Encoding runs client-side, so unreleased assets stay on your device." },
      ],
      useCases: [
        { audience: "Developers", scenario: "Migrating a static site from PNG to WebP", outcome: "Cut image bytes on every page in one pass." },
        { audience: "Marketers", scenario: "Publishing lighter product shots for a landing page", outcome: "Faster load times without a designer round-trip." },
        { audience: "Bloggers", scenario: "Optimizing a photo-heavy article", outcome: "Ship the post without slowing mobile readers." },
      ],
      bestPractices: ["Use a lower quality for photos and a high one for logos and sharp graphics.", "Compare the size shown after converting: simple graphics can come out larger than the PNG."],
      warnings: ["A handful of legacy platforms still reject WebP uploads; keep a PNG copy if you rely on them."],
      troubleshooting: [
        { symptom: "Sharp edges look fuzzy", cause: "The quality was too low for a graphic.", fix: "Convert again with a higher quality, or keep the PNG for logos and interface art." },
      ],
      privacyNote: "Encoding runs locally in your browser. Nothing is uploaded.",
      accessibilityNote: "Quality is a labelled field you can type into with the keyboard.",
      glossaryRefs: ["png", "webp"],
      expandedFaqs: [
        { q: "How much smaller is WebP?", a: "It depends on the picture. Photos usually shrink a lot; simple graphics with few colours can come out larger. The result shows the size before and after." },
        { q: "Do all browsers support WebP?", a: "Current versions of Chrome, Edge, Firefox and Safari show WebP pictures. Writing one is up to your browser: if it cannot, the tool stops with a message instead of saving another type under a WebP name." },
        { q: "Is any detail lost?", a: "Below quality 100, some. At 100 the tool asks your browser for its best quality; whether every pixel is then stored exactly depends on the browser." },
        { q: "Is transparency preserved?", a: "Yes. WebP holds see-through areas and they are kept at every quality." },
      ],
      cta: { primary: "Convert a PNG now", secondary: "Try Image Compressor" },
      author: "DocTools Editorial",
      reviewer: "DocTools Image Engineering",
    },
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "Image | Convert",
        headline: "Convert WebP images back to PNG",
        subheadline: "Turn WebP files into lossless PNGs in your browser when a downstream tool needs the older format.",
        valueProps: ["PNG stores each pixel exactly", "See-through areas kept", "Up to 20 pictures at once", "Files never leave your device"],
      },
      benefits: [
        { title: "Compatibility everywhere", body: "PNG is accepted by every legacy tool that has not caught up with WebP yet." },
        { title: "Lossless conversion", body: "No additional quality loss is introduced when decoding WebP to PNG." },
        { title: "Transparency intact", body: "Alpha channels carry over so overlays and logos keep their masks." },
      ],
      useCases: [
        { audience: "Design teams", scenario: "Importing WebP assets into an older editor", outcome: "PNG that opens without a plugin." },
        { audience: "Print vendors", scenario: "Delivering PNG masters to a printer", outcome: "File ready for the print workflow." },
        { audience: "Marketing ops", scenario: "Uploading to a CMS that rejects WebP", outcome: "PNG that passes the upload validator." },
      ],
      bestPractices: [
        "Keep the original WebP as your master; PNG files are much larger.",
        "Batch the conversion when handing off a folder of assets to avoid one-by-one uploads.",
      ],
      warnings: [
        "PNG files can be 5-10x larger than the source WebP; only convert when a downstream tool requires it.",
      ],
      troubleshooting: [
        { symptom: "Output PNG looks pixelated", cause: "The source WebP was already low resolution", fix: "Re-export the source at a higher resolution before converting." },
        { symptom: "Transparency turned black", cause: "The viewer does not honor the alpha channel", fix: "Open the PNG in an image editor that supports transparency." },
      ],
      expandedFaqs: [
        { q: "Is quality preserved?", a: "PNG is lossless, so no additional quality loss is introduced by this conversion." },
        { q: "Do animated WebPs convert?", a: "Only the first frame converts to PNG. Use a GIF or APNG tool for animation." },
        { q: "Can I batch convert?", a: "Yes. Drop multiple WebP files and download the PNGs as a ZIP." },
      ],
      privacyNote: "Conversion runs locally in your browser. Nothing is uploaded.",
      accessibilityNote: "Fully keyboard navigable; drop zones expose ARIA labels and screen-reader status updates.",
      glossaryRefs: ["webp", "png"],
      cta: { primary: "Convert a WebP now", secondary: "Try PNG to WebP" },
      author: "DocTools Editorial",
      reviewer: "DocTools Image Engineering",
    },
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "Image | Convert",
        headline: "Open iPhone HEIC photos anywhere as JPG",
        subheadline: "Convert HEIC and HEIF files to JPG in your browser so every recipient can view them.",
        valueProps: ["Preserves EXIF and orientation", "Batch a full camera roll", "Adjustable JPEG quality", "Files never leave your device"],
      },
      benefits: [
        { title: "Send to anyone", body: "JPG opens on every OS, email client, and CMS without extra software." },
        { title: "Keep the memories", body: "Camera EXIF (date, location, camera model) carries over so photo apps still sort correctly." },
        { title: "Private conversion", body: "Photos never leave the device, which matters for personal albums and unreleased shoots." },
      ],
      useCases: [
        { audience: "iPhone users", scenario: "Sharing a shoot with a Windows collaborator", outcome: "Files open natively on the recipient's machine." },
        { audience: "Real estate", scenario: "Uploading property photos to a listing portal", outcome: "JPGs the portal accepts without conversion errors." },
        { audience: "Insurance", scenario: "Submitting claim photos to an adjuster portal", outcome: "Every attachment opens on first click." },
      ],
      bestPractices: ["Keep JPEG quality at 90+ for photos you may edit later.", "Strip GPS EXIF before sharing publicly if location matters."],
      warnings: ["JPEG is lossy; keep the HEIC master if you may re-edit."],
      troubleshooting: [
        { symptom: "Photos import rotated", cause: "EXIF orientation was ignored downstream.", fix: "Enable auto-rotate before export so pixels bake in the orientation." },
      ],
      privacyNote: "Conversion runs locally in your browser via WebAssembly. Photos never leave your device.",
      accessibilityNote: "Quality slider, EXIF toggle, and batch controls are keyboard operable.",
      glossaryRefs: ["heic", "jpeg"],
      expandedFaqs: [
        { q: "Why can't I open HEIC on Windows?", a: "Windows needs a paid codec for native HEIC support. Converting to JPG makes the photo universally viewable." },
        { q: "Is EXIF metadata preserved?", a: "Yes. Camera model, timestamp, and GPS carry across by default; toggle to strip them for privacy." },
        { q: "Does Live Photo motion transfer?", a: "No. The still image is extracted; the paired MOV is not embedded in JPG. Export both separately if needed." },
        { q: "Can I batch convert an iPhone dump?", a: "Yes. Drop a folder or hundreds of HEICs at once; the tool streams outputs into a ZIP as they finish." },
      ],
      cta: { primary: "Convert HEIC now", secondary: "Try Image Compressor" },
      author: "DocTools Editorial",
      reviewer: "DocTools Image Engineering",
    },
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "Image | Edit",
        headline: "Resize images without distortion",
        subheadline: "Set exact pixel dimensions or scale by percent in your browser, with aspect ratio locked by default.",
        valueProps: ["Locks aspect ratio to prevent stretch", "Pick JPG, PNG, or WebP output", "Batch dozens at a time", "Files never leave your device"],
      },
      benefits: [
        { title: "Hit any size spec", body: "Design systems, social platforms, and print all demand exact dimensions; the resizer nails them in one click." },
        { title: "Stop paying for extra pixels", body: "Resizing before compression is the single biggest byte-saver for image-heavy pages." },
        { title: "Private and fast", body: "Everything runs in the browser, so brand assets stay on your device." },
      ],
      useCases: [
        { audience: "Social media", scenario: "Producing 1080x1080 posts from a landscape photo", outcome: "Frames sized for the platform in seconds." },
        { audience: "Developers", scenario: "Generating responsive image variants for a build", outcome: "Ready-made assets for srcset without a bundler plugin." },
        { audience: "Print teams", scenario: "Downsizing a hero shot to a spec sheet size", outcome: "Files that pass DPI checks in the layout tool." },
      ],
      bestPractices: ["Resize down, not up, to avoid blur.", "Match final render size to avoid double resizing at runtime."],
      warnings: ["Upsizing beyond source resolution produces soft images."],
      troubleshooting: [
        { symptom: "Image looks stretched", cause: "Aspect ratio lock was turned off.", fix: "Re-enable the aspect lock and enter one dimension only." },
      ],
      privacyNote: "Resizing runs locally in your browser. Nothing is uploaded.",
      accessibilityNote: "Dimension inputs, aspect toggle, and format switch are keyboard operable.",
      glossaryRefs: ["jpeg", "png", "webp"],
      expandedFaqs: [
        { q: "Which resampling algorithm is used?", a: "Lanczos-3 by default for a sharp downscale. Bilinear is available for softer upscales." },
        { q: "Can I lock aspect ratio?", a: "Yes. Lock is on by default; unlock to stretch to arbitrary dimensions." },
        { q: "What if I only set width or height?", a: "The other dimension is computed to preserve aspect ratio automatically." },
        { q: "Does resizing degrade quality?", a: "Downscaling looks crisp. Upscaling beyond source resolution invents pixels, so expect softness above ~150%." },
      ],
      cta: { primary: "Resize an image now", secondary: "Try Image Compressor" },
      author: "DocTools Editorial",
      reviewer: "DocTools Image Engineering",
    },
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "Image | Compress",
        headline: "Shrink images without a visible quality drop",
        subheadline: "Compress JPG, PNG, and WebP files in your browser. Batch dozens at a time. Nothing uploads.",
        valueProps: ["Lossy or lossless per format", "Batch export as ZIP", "Preserves EXIF unless stripped", "Files never leave your device"],
      },
      benefits: [
        { title: "Faster sites, happier users", body: "Smaller images translate to lower LCP scores and better mobile experience." },
        { title: "Storage that lasts", body: "Trim photo libraries and asset folders by 40-70% with no visible impact." },
        { title: "Privacy first", body: "Compression runs locally, so personal photos and unreleased brand assets never leave your device." },
      ],
      useCases: [
        { audience: "E-commerce", scenario: "Slimming a catalog of 500 product photos before upload", outcome: "Faster storefront and cheaper CDN bills." },
        { audience: "Photographers", scenario: "Emailing proofs without hitting inbox limits", outcome: "Send full sets in one message." },
        { audience: "Bloggers", scenario: "Optimizing hero images for a new article", outcome: "Ship without waiting on a designer." },
      ],
      bestPractices: ["Start at quality 80 for photos and drop only if you still exceed your byte budget.", "Resize before compressing to avoid paying for pixels you never render."],
      warnings: ["Repeated lossy passes stack quality loss; compress once at final size."],
      troubleshooting: [
        { symptom: "Colors look washed after compression", cause: "Aggressive chroma subsampling.", fix: "Re-run at a higher quality setting or switch to lossless." },
      ],
      privacyNote: "Compression runs locally in your browser via WebAssembly. Nothing is uploaded.",
      accessibilityNote: "Quality controls, format switches, and reset buttons are fully keyboard operable.",
      glossaryRefs: ["jpeg", "png", "webp", "compression"],
      expandedFaqs: [
        { q: "What compression is applied?", a: "JPGs use MozJPEG-tuned quantization; PNGs use pngquant palette reduction; WebPs use libwebp near-lossless." },
        { q: "Will EXIF be removed?", a: "Yes by default, which trims a few KB and removes GPS/camera data. Toggle to keep it." },
        { q: "How aggressive can I go?", a: "Choose Balanced (default), Web (aggressive), or Custom to dial per-format quality manually." },
        { q: "Are results visually lossless?", a: "Balanced mode targets SSIM 0.98+, meaning differences are imperceptible in normal viewing." },
      ],
      cta: { primary: "Compress images now", secondary: "Try Image Resizer" },
      author: "DocTools Editorial",
      reviewer: "DocTools Image Engineering",
    },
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "Data | Convert",
        headline: "Turn CSV data into an Excel workbook",
        subheadline: "Convert CSV files to XLSX in your browser with correct data types, encoding, and delimiter handling.",
        valueProps: ["Auto-detects delimiter", "UTF-8 and BOM safe", "Preserves numbers and dates", "Files never leave your device"],
      },
      benefits: [
        { title: "Real Excel, not CSV renamed", body: "Output is a proper XLSX with typed cells, so formulas and pivots work out of the box." },
        { title: "Handles messy exports", body: "Semicolon, tab, and pipe delimiters plus European decimal formats all convert cleanly." },
        { title: "Private data conversion", body: "Data stays local, which matters for HR, finance, and customer exports." },
      ],
      useCases: [
        { audience: "Finance", scenario: "Loading a bank export into a monthly report", outcome: "XLSX ready to pivot in Excel." },
        { audience: "Ops", scenario: "Converting a system CSV dump for a stakeholder", outcome: "Formatted workbook instead of a raw CSV." },
        { audience: "Analysts", scenario: "Standardizing team CSVs into an XLSX template", outcome: "Consistent input for downstream analysis." },
      ],
      bestPractices: ["Verify the detected delimiter on the first preview row.", "Explicitly set encoding for CSVs exported from legacy systems."],
      warnings: ["Extremely large CSVs may hit browser memory limits; split first if you exceed 200 MB."],
      troubleshooting: [
        { symptom: "Non-ASCII characters look garbled", cause: "Wrong encoding assumed.", fix: "Re-run with UTF-8 or Windows-1252 explicitly selected." },
      ],
      privacyNote: "Conversion runs locally in your browser. Nothing is uploaded.",
      accessibilityNote: "Delimiter selector and preview grid are fully keyboard navigable.",
      glossaryRefs: ["csv", "xlsx"],
      expandedFaqs: [
        { q: "Which delimiter is detected?", a: "The tool auto-detects comma, semicolon, tab, and pipe. Override in options if detection is wrong." },
        { q: "How are dates parsed?", a: "ISO 8601 dates convert to Excel date cells; ambiguous formats stay as text to avoid misinterpretation." },
        { q: "Can I convert multiple CSVs into one workbook?", a: "Yes. Drop several CSVs and choose Merge into workbook; each becomes its own sheet named after the file." },
        { q: "What about UTF-8 with BOM?", a: "Encoding is auto-detected, including UTF-8 with BOM, UTF-16, and legacy Windows-1252." },
      ],
      cta: { primary: "Convert a CSV now", secondary: "Try Excel to CSV" },
      author: "DocTools Editorial",
      reviewer: "DocTools Data Engineering",
    },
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "Data | Convert",
        headline: "Export Excel worksheets to CSV",
        subheadline: "Convert XLSX or XLS to CSV in your browser with control over sheet, delimiter, and encoding.",
        valueProps: ["Pick any sheet", "Choose delimiter and encoding", "Preserves numeric precision", "Files never leave your device"],
      },
      benefits: [
        { title: "Feed any pipeline", body: "CSV is the universal input for databases, BI, and scripting; export cleanly in one step." },
        { title: "Private conversion", body: "Spreadsheets stay on your device, which matters for financial and HR data." },
        { title: "Encoding aware", body: "Choose UTF-8 or Windows-1252 so downstream systems parse accents and symbols correctly." },
      ],
      useCases: [
        { audience: "Data engineers", scenario: "Loading an Excel export into a warehouse", outcome: "CSV ready for the ingestion job." },
        { audience: "Ops", scenario: "Sharing a sheet with a partner who cannot open XLSX", outcome: "Compatible CSV without a license issue." },
        { audience: "Finance", scenario: "Handing an accountant a plain-text export", outcome: "CSV that opens in any tool." },
      ],
      bestPractices: [
        "Use UTF-8 unless the receiving system explicitly requires another encoding.",
        "Quote all fields when values may contain the delimiter or line breaks.",
      ],
      warnings: [
        "Formulas convert to their computed values; the original expressions are not preserved in CSV.",
      ],
      troubleshooting: [
        { symptom: "Numbers show as scientific notation", cause: "The receiving tool auto-formatted a long integer", fix: "Import as text or prefix values with an apostrophe in the source sheet." },
        { symptom: "Accented characters look garbled", cause: "The consumer expects a different encoding", fix: "Re-export using UTF-8 with BOM or the encoding your consumer requires." },
      ],
      expandedFaqs: [
        { q: "Which sheet is exported?", a: "The active sheet by default; choose another sheet in the tool." },
        { q: "Are formulas kept?", a: "No. CSV stores values only. Formulas evaluate at export time." },
        { q: "Can I pick a delimiter?", a: "Yes. Comma, semicolon, tab, and pipe are supported." },
      ],
      privacyNote: "Conversion runs locally in your browser. Nothing is uploaded.",
      accessibilityNote: "Fully keyboard navigable; sheet picker and options expose ARIA labels.",
      glossaryRefs: ["xlsx", "csv"],
      cta: { primary: "Convert an Excel file now", secondary: "Try CSV to Excel" },
      author: "DocTools Editorial",
      reviewer: "DocTools Data Engineering",
    },
  }),
  t({
    id: "json-to-excel",
    slug: "json-to-excel",
    name: "JSON to Excel",
    h1: "Convert JSON to Excel online",
    answer:
      "JSON to Excel converts JSON arrays or objects into an XLSX workbook with rows, columns, and correct data types. Conversion happens locally in the tab, so no data leaves your device.",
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
    content: {
      status: "gold",
      hero: {
        eyebrow: "Data | Convert",
        headline: "Turn JSON payloads into Excel workbooks",
        subheadline: "Convert JSON arrays or objects to XLSX in your browser, with intelligent flattening of nested structures.",
        valueProps: ["Flattens nested objects to columns", "Preserves numeric and date types", "Handles arrays as multiple rows", "Files never leave your device"],
      },
      benefits: [
        { title: "From API to spreadsheet", body: "Turn any API response into a workbook stakeholders can filter and pivot without engineering help." },
        { title: "Private conversion", body: "JSON stays on your device, which matters for API responses containing customer data." },
        { title: "Type-aware", body: "Numbers, dates, and booleans keep their types so pivot tables and formulas work immediately." },
      ],
      useCases: [
        { audience: "Product managers", scenario: "Sharing an API export with a non-technical team", outcome: "Workbook ready for review and comments." },
        { audience: "QA", scenario: "Comparing JSON test payloads in a spreadsheet", outcome: "Tabular diffs instead of raw JSON." },
        { audience: "Analysts", scenario: "Loading a webhook payload into Excel", outcome: "Filterable table without a scripting step." },
      ],
      bestPractices: [
        "Preview the sheet before downloading to confirm the flattening matches the schema you expect.",
        "For very large arrays, split the JSON into batches so Excel opens the file smoothly.",
      ],
      warnings: [
        "Deeply nested arrays may produce very wide sheets; consider a raw export if you need to preserve structure.",
      ],
      troubleshooting: [
        { symptom: "Dates come in as text", cause: "The source JSON stored dates as strings", fix: "Format the column as date in Excel or pre-parse to ISO 8601 in the source." },
        { symptom: "Too many columns after flattening", cause: "The JSON contains deeply nested objects", fix: "Export as raw JSON in one column or pre-flatten a subset in your source." },
      ],
      expandedFaqs: [
        { q: "Are nested objects flattened?", a: "Yes. Nested objects flatten to dot-notation columns unless you export as raw." },
        { q: "How big can the JSON be?", a: "Files up to about 50 MB convert comfortably in the browser; larger files may need a batching approach." },
        { q: "Are arrays turned into rows?", a: "Top-level arrays become rows; nested arrays either flatten to columns or serialize as text." },
      ],
      privacyNote: "Conversion runs locally in your browser. Nothing is uploaded.",
      accessibilityNote: "Fully keyboard navigable; preview table exposes ARIA labels and screen-reader summaries.",
      glossaryRefs: ["json", "xlsx"],
      cta: { primary: "Convert JSON now", secondary: "Try CSV to Excel" },
      author: "DocTools Editorial",
      reviewer: "DocTools Data Engineering",
    },
  }),
  t({
    id: "ocr-pdf",
    slug: "ocr-pdf",
    name: "OCR PDF",
    h1: "OCR a PDF online",
    answer:
      "OCR PDF recognizes text in selected scanned PDF pages and adds an invisible searchable text layer over each original page, retaining the source page artwork. Ten selectable language models run locally in the browser; PDF files are never uploaded.",
    description: "Make scanned PDFs searchable with 10 local OCR languages. Original pages stay intact; choose pages and run everything in your browser.",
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
      { q: "Which languages are supported?", a: "English, French, German, Spanish, Italian, Portuguese, Arabic, Chinese (Simplified), Japanese, and Korean. Select more than one for mixed-language scans." },
      { q: "Does OCR change the visual layout?", a: "No. It adds Tesseract's text-only OCR layer to the original PDF pages rather than rebuilding the pages from OCR text." },
      { q: "Are the OCR files loaded from a third-party service?", a: "No. The OCR worker and selected language models are served by DocTools from the same site. Your PDF stays in your browser." },
      { q: "Can I OCR only some pages?", a: "Yes. Enter page numbers or ranges such as 1-3, 5. Pages that already contain text are skipped unless you turn that option off." },
    ],
    howTo: [
      { name: "Upload the scanned PDF", text: "Drop your scanned PDF into the tool." },
      { name: "Run OCR", text: "Wait for recognition to complete locally in your browser." },
      { name: "Download the searchable PDF", text: "Save the OCR'd PDF." },
    ],
    updatedAt: "2026-11-15",
    indexable: true,
    content: {
      status: "gold",
      hero: {
        eyebrow: "PDF | Edit",
        headline: "Make scanned PDFs searchable",
        subheadline: "Add an invisible text layer without replacing the source PDF pages. Recognition and selected language files stay on your device.",
        valueProps: ["Searchable text over original pages", "Ten selectable languages", "Choose pages or skip existing text", "Files never leave your device"],
      },
      benefits: [
        { title: "Search scanned pages", body: "Add recognized text to image-only pages while keeping the original page artwork in the PDF." },
        { title: "Choose the right languages", body: "Select one or more installed OCR languages for scans that include different scripts." },
        { title: "Private by design", body: "The OCR worker and language models come from DocTools. The PDF is processed locally and never uploaded." },
      ],
      useCases: [
        { audience: "Legal", scenario: "Making discovery scans searchable for review", outcome: "Cut hours of manual reading per bundle." },
        { audience: "Researchers", scenario: "Turning a stack of scanned articles into a citable library", outcome: "Search citations across the whole set." },
        { audience: "Small businesses", scenario: "Digitizing paper receipts and invoices", outcome: "Query expenses without opening every file." },
      ],
      bestPractices: ["Choose a language that matches the page; select multiple only for mixed-language scans.", "Run OCR on specific pages when only part of a PDF is scanned."],
      warnings: ["Handwritten text is not reliably recognized."],
      troubleshooting: [
        { symptom: "Recognition is spotty", cause: "Low scan resolution, a mismatched language, skew, or handwriting.", fix: "Select the page's language, straighten the scan, or use a clearer image. Check the resulting text against the page." },
      ],
      privacyNote: "OCR runs on-device with WebAssembly. No page is transmitted.",
      accessibilityNote: "Language selector and run controls are keyboard reachable with clear focus.",
      glossaryRefs: ["pdf", "ocr"],
      expandedFaqs: [
        { q: "Which languages are supported?", a: "English, French, German, Spanish, Italian, Portuguese, Arabic, Chinese (Simplified), Japanese, and Korean. Select more than one for mixed-language documents." },
        { q: "Does the layout survive?", a: "The original PDF pages remain in place. OCR adds a text-only hidden layer so the scan remains visible while recognized words become searchable." },
        { q: "How accurate is it?", a: "Recognition depends on scan quality, page rotation, type size, and language. Clear printed scans generally work better than handwriting or low-resolution images; check important text against the scan." },
        { q: "Can I OCR only certain pages?", a: "Yes. Enter a page range such as 1-3, 5. Pages already containing text are skipped by default." },
      ],
      cta: { primary: "OCR a PDF now", secondary: "Try Compress PDF" },
      author: "DocTools Editorial",
      reviewer: "DocTools PDF Engineering",
    },
  }),
];

/** Fast lookup by id. */
export const TOOL_MAP: Record<string, Tool> = Object.fromEntries(TOOLS.map((t) => [t.id, t]));

export const findTool = (id: string) => TOOL_MAP[id];

export const toolsByCategory = (categoryId: string) =>
  TOOLS.filter((t) => t.categoryId === categoryId);

export const toolsBySubcategory = (categoryId: string, subcategoryId: string) =>
  TOOLS.filter((t) => t.categoryId === categoryId && t.subcategoryId === subcategoryId);

/** Canonical URL for a tool: /{tool-slug}. */
export const toolUrl = (tool: Tool) => url.toolFlat(tool);
