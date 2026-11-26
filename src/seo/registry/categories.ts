/**
 * Wave S1 | Canonical category + subcategory registry.
 *
 * Hub-and-spoke IA: every tool belongs to exactly one subcategory, every
 * subcategory to one category. Category slugs are the URL segment
 * `/category/{slug}`; tools use their shipped flat `/{tool-slug}` routes.
 *
 * Never rename an existing slug; add a redirect in the router instead.
 */

export interface Subcategory {
  id: string;
  slug: string;
  name: string;
  summary: string;
  entityIds: string[];
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  /** Verb-first tagline used as H1 on the hub page. */
  h1: string;
  /** 40-60 word direct answer block for AI Overviews / Perplexity. */
  answer: string;
  /** SERP-facing description. */
  description: string;
  entityIds: string[];
  subcategories: Subcategory[];
}

export const CATEGORIES: Category[] = [
  {
    id: "pdf",
    slug: "pdf",
    name: "PDF tools",
    h1: "Free online PDF tools",
    answer:
      "PDF tools let you merge, split, compress, convert, edit, sign, and secure PDF documents in your browser. All processing happens locally on your device, so files are never uploaded to a server.",
    description:
      "Free, private PDF tools that run in your browser. Merge, split, compress, convert, edit, and sign PDFs with no signup and no upload.",
    entityIds: ["pdf", "pdf-a", "ocr"],
    subcategories: [
      { id: "pdf-convert", slug: "convert", name: "Convert PDF", summary: "Convert PDFs to and from Word, Excel, JPG, PNG, and more.", entityIds: ["pdf", "docx", "xlsx", "jpeg", "png"] },
      { id: "pdf-organize", slug: "organize", name: "Organize PDF", summary: "Merge, split, extract, reorder, and remove PDF pages.", entityIds: ["pdf"] },
      { id: "pdf-optimize", slug: "optimize", name: "Optimize PDF", summary: "Compress, repair, and shrink PDF file size while preserving quality.", entityIds: ["pdf", "compression"] },
      { id: "pdf-edit", slug: "edit", name: "Edit PDF", summary: "Annotate, highlight, redact, add text, or replace content in PDFs.", entityIds: ["pdf"] },
      { id: "pdf-secure", slug: "secure", name: "Secure PDF", summary: "Protect, unlock, sign, and validate PDF documents.", entityIds: ["pdf"] },
    ],
  },
  {
    id: "image",
    slug: "image",
    name: "Image tools",
    h1: "Free online image tools",
    answer:
      "Image tools let you compress, convert, resize, crop, and edit photos and graphics directly in your browser. Everything runs locally with no upload, keeping originals private.",
    description:
      "Convert, compress, resize, and edit images (JPG, PNG, WebP, HEIC, SVG) privately in your browser. No signup, no upload.",
    entityIds: ["jpeg", "png", "webp", "heic", "svg", "avif", "gif", "bmp"],
    subcategories: [
      { id: "image-convert", slug: "convert", name: "Convert image", summary: "Convert between JPG, PNG, WebP, HEIC, SVG, GIF, and BMP.", entityIds: ["jpeg", "png", "webp", "heic", "svg"] },
      { id: "image-compress", slug: "compress", name: "Compress image", summary: "Shrink image file size for the web while preserving visual quality.", entityIds: ["jpeg", "png", "webp", "compression"] },
      { id: "image-edit", slug: "edit", name: "Edit image", summary: "Crop, resize, rotate, flip, blur, and adjust images in the browser.", entityIds: ["jpeg", "png"] },
      { id: "image-analyze", slug: "analyze", name: "Analyze image", summary: "Inspect image metadata, DPI, color palette, and format details.", entityIds: ["exif", "jpeg", "png"] },
    ],
  },
  {
    id: "document",
    slug: "document",
    name: "Document tools",
    h1: "Free online document tools",
    answer:
      "Document tools convert and process Word, Excel, PowerPoint, and text files in your browser without installing Office. Files stay on your device throughout the workflow.",
    description:
      "Convert and process Word, Excel, PowerPoint, and text documents in your browser. No Office install, no upload.",
    entityIds: ["docx", "xlsx", "pptx", "txt", "html"],
    subcategories: [
      { id: "document-word", slug: "word", name: "Word tools", summary: "Convert, split, and process Microsoft Word documents.", entityIds: ["docx"] },
      { id: "document-excel", slug: "excel", name: "Excel tools", summary: "Convert, split, merge, and extract data from Excel spreadsheets.", entityIds: ["xlsx", "csv"] },
      { id: "document-powerpoint", slug: "powerpoint", name: "PowerPoint tools", summary: "Convert, split, and compress PowerPoint presentations.", entityIds: ["pptx"] },
    ],
  },
  {
    id: "data",
    slug: "data",
    name: "Data tools",
    h1: "Free online data conversion tools",
    answer:
      "Data tools convert between CSV, JSON, and Excel formats and reshape tabular data in your browser. No upload required, so sensitive datasets never leave your device.",
    description:
      "Convert between CSV, JSON, and Excel formats and clean tabular data privately in your browser.",
    entityIds: ["csv", "json", "xlsx"],
    subcategories: [
      { id: "data-convert", slug: "convert", name: "Convert data", summary: "Convert between CSV, JSON, and Excel formats.", entityIds: ["csv", "json", "xlsx"] },
    ],
  },
  {
    id: "developer",
    slug: "developer",
    name: "Developer tools",
    h1: "Free online developer tools",
    answer:
      "Developer tools cover encoding, hashing, format conversion, and text transformations that engineers reach for daily. All processing is client-side, so tokens and payloads stay private.",
    description:
      "Free browser-based utilities for developers: encoding, hashing, formatters, and converters. Nothing leaves your machine.",
    entityIds: ["json", "base64", "hashing", "html"],
    subcategories: [
      { id: "developer-encode", slug: "encode", name: "Encoding tools", summary: "Encode and decode Base64, URLs, and other formats.", entityIds: ["base64"] },
      { id: "developer-hash", slug: "hash", name: "Hashing tools", summary: "Generate cryptographic hashes (MD5, SHA family) locally.", entityIds: ["hashing"] },
      { id: "developer-format", slug: "format", name: "Formatters", summary: "Format, validate, and beautify JSON, HTML, and code.", entityIds: ["json", "html"] },
    ],
  },
  {
    id: "text",
    slug: "text",
    name: "Text tools",
    h1: "Free online text tools",
    answer:
      "Text tools transform, count, and clean written content in your browser. Ideal for editors, writers, and developers preparing copy for the web.",
    description:
      "Transform, count, and clean text right in your browser. Word count, case conversion, deduplication, and more.",
    entityIds: ["txt"],
    subcategories: [
      { id: "text-transform", slug: "transform", name: "Transform text", summary: "Change case, remove duplicates, and reshape text.", entityIds: ["txt"] },
    ],
  },
  {
    id: "design",
    slug: "design",
    name: "Design tools",
    h1: "Free online design tools",
    answer:
      "Design tools help you work with SVG assets, colors, collages, and social-media formats in the browser without a design suite install.",
    description:
      "Work with SVGs, color palettes, collages, and social formats in the browser.",
    entityIds: ["svg", "png", "jpeg"],
    subcategories: [
      { id: "design-svg", slug: "svg", name: "SVG tools", summary: "Convert SVGs to raster formats and back.", entityIds: ["svg", "png", "jpeg"] },
      { id: "design-social", slug: "social", name: "Social media tools", summary: "Create Instagram stories, collages, and social assets.", entityIds: ["png", "jpeg"] },
    ],
  },
];

export const CATEGORY_MAP: Record<string, Category> = Object.fromEntries(
  CATEGORIES.map((c) => [c.id, c]),
);

export const findCategory = (id: string) => CATEGORY_MAP[id];
export const findSubcategory = (categoryId: string, subId: string) =>
  findCategory(categoryId)?.subcategories.find((s) => s.id === subId);
