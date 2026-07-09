/**
 * Wave S1 | Canonical entity registry.
 *
 * Every entity we care about semantically (formats, standards, techniques)
 * lives here once, with sameAs Wikipedia/Wikidata URIs so we can align with
 * Google's Knowledge Graph. Referenced by tool + category registries and by
 * per-page JSON-LD (`about`, `mentions`).
 *
 * Rule: never inline entity strings in components. Always look up via id here.
 */

export type EntityKind =
  | "file-format"
  | "standard"
  | "technique"
  | "domain"
  | "audience"
  | "software";

export interface EntityRef {
  id: string;
  /** Canonical display name; used as anchor text and JSON-LD `name`. */
  name: string;
  /** Short definition (<= 160 chars). Feeds glossary + AI answer blocks. */
  definition: string;
  kind: EntityKind;
  /** URIs Google associates with this entity. Order matters (most authoritative first). */
  sameAs: string[];
  /** Optional acronym expansions ("JPEG" -> "Joint Photographic Experts Group"). */
  aka?: string[];
  /** Optional MIME types (file-format entities). */
  mimeTypes?: string[];
  /** Optional file extensions without the dot ("jpg", "jpeg"). */
  extensions?: string[];
}

const e = <T extends EntityRef>(x: T) => x;

export const ENTITIES: Record<string, EntityRef> = {
  pdf: e({
    id: "pdf",
    name: "PDF",
    aka: ["Portable Document Format"],
    definition:
      "Portable Document Format, an ISO-standard file format for exchanging documents independent of software, hardware, or operating system.",
    kind: "file-format",
    sameAs: [
      "https://en.wikipedia.org/wiki/PDF",
      "https://www.wikidata.org/wiki/Q42332",
    ],
    mimeTypes: ["application/pdf"],
    extensions: ["pdf"],
  }),
  "pdf-a": e({
    id: "pdf-a",
    name: "PDF/A",
    definition: "ISO-standardized version of PDF designed for long-term archival of electronic documents.",
    kind: "standard",
    sameAs: ["https://en.wikipedia.org/wiki/PDF/A", "https://www.wikidata.org/wiki/Q1050948"],
    extensions: ["pdf"],
  }),
  jpeg: e({
    id: "jpeg",
    name: "JPEG",
    aka: ["JPG", "Joint Photographic Experts Group"],
    definition: "Lossy compressed raster image format widely used for photographs.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/JPEG", "https://www.wikidata.org/wiki/Q2195"],
    mimeTypes: ["image/jpeg"],
    extensions: ["jpg", "jpeg"],
  }),
  png: e({
    id: "png",
    name: "PNG",
    aka: ["Portable Network Graphics"],
    definition: "Lossless raster image format supporting transparency, ideal for graphics, screenshots, and logos.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/Portable_Network_Graphics", "https://www.wikidata.org/wiki/Q178051"],
    mimeTypes: ["image/png"],
    extensions: ["png"],
  }),
  webp: e({
    id: "webp",
    name: "WebP",
    definition: "Modern raster image format developed by Google offering both lossy and lossless compression for the web.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/WebP", "https://www.wikidata.org/wiki/Q1043043"],
    mimeTypes: ["image/webp"],
    extensions: ["webp"],
  }),
  avif: e({
    id: "avif",
    name: "AVIF",
    definition: "AV1 Image File Format, a modern image format offering superior compression to JPEG and WebP.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/AVIF", "https://www.wikidata.org/wiki/Q59005968"],
    mimeTypes: ["image/avif"],
    extensions: ["avif"],
  }),
  heic: e({
    id: "heic",
    name: "HEIC",
    aka: ["HEIF"],
    definition: "High Efficiency Image Container format used by Apple devices, offering better compression than JPEG.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/High_Efficiency_Image_File_Format", "https://www.wikidata.org/wiki/Q20895241"],
    mimeTypes: ["image/heic", "image/heif"],
    extensions: ["heic", "heif"],
  }),
  gif: e({
    id: "gif",
    name: "GIF",
    definition: "Graphics Interchange Format, a raster image format supporting animations and a limited color palette.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/GIF", "https://www.wikidata.org/wiki/Q2192"],
    mimeTypes: ["image/gif"],
    extensions: ["gif"],
  }),
  svg: e({
    id: "svg",
    name: "SVG",
    aka: ["Scalable Vector Graphics"],
    definition: "XML-based vector image format supported natively by all modern browsers.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/Scalable_Vector_Graphics", "https://www.wikidata.org/wiki/Q80735"],
    mimeTypes: ["image/svg+xml"],
    extensions: ["svg"],
  }),
  bmp: e({
    id: "bmp",
    name: "BMP",
    definition: "Bitmap image file format used primarily on Microsoft Windows.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/BMP_file_format", "https://www.wikidata.org/wiki/Q192869"],
    mimeTypes: ["image/bmp"],
    extensions: ["bmp"],
  }),
  docx: e({
    id: "docx",
    name: "Word document",
    aka: ["DOCX", "DOC"],
    definition: "Microsoft Word document format based on Office Open XML.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/Office_Open_XML", "https://www.wikidata.org/wiki/Q27203404"],
    mimeTypes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    extensions: ["docx", "doc"],
  }),
  xlsx: e({
    id: "xlsx",
    name: "Excel spreadsheet",
    aka: ["XLSX", "XLS"],
    definition: "Microsoft Excel spreadsheet format for tabular data, formulas, charts, and workbooks.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/Microsoft_Excel"],
    mimeTypes: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
    extensions: ["xlsx", "xls"],
  }),
  pptx: e({
    id: "pptx",
    name: "PowerPoint presentation",
    aka: ["PPTX", "PPT"],
    definition: "Microsoft PowerPoint presentation format for slide decks.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/Microsoft_PowerPoint"],
    mimeTypes: ["application/vnd.openxmlformats-officedocument.presentationml.presentation"],
    extensions: ["pptx", "ppt"],
  }),
  csv: e({
    id: "csv",
    name: "CSV",
    aka: ["Comma-Separated Values"],
    definition: "Plain-text tabular format where each line is a record and fields are separated by commas.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/Comma-separated_values", "https://www.wikidata.org/wiki/Q935809"],
    mimeTypes: ["text/csv"],
    extensions: ["csv"],
  }),
  json: e({
    id: "json",
    name: "JSON",
    aka: ["JavaScript Object Notation"],
    definition: "Lightweight text data-interchange format based on a subset of JavaScript object syntax.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/JSON", "https://www.wikidata.org/wiki/Q2063"],
    mimeTypes: ["application/json"],
    extensions: ["json"],
  }),
  html: e({
    id: "html",
    name: "HTML",
    definition: "HyperText Markup Language, the standard markup language for documents displayed in web browsers.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/HTML", "https://www.wikidata.org/wiki/Q8811"],
    mimeTypes: ["text/html"],
    extensions: ["html", "htm"],
  }),
  txt: e({
    id: "txt",
    name: "Plain text",
    definition: "Unformatted text file containing only readable characters and basic whitespace.",
    kind: "file-format",
    sameAs: ["https://en.wikipedia.org/wiki/Plain_text"],
    mimeTypes: ["text/plain"],
    extensions: ["txt"],
  }),
  ocr: e({
    id: "ocr",
    name: "Optical character recognition",
    aka: ["OCR"],
    definition: "Electronic conversion of images of typed, handwritten, or printed text into machine-encoded text.",
    kind: "technique",
    sameAs: ["https://en.wikipedia.org/wiki/Optical_character_recognition", "https://www.wikidata.org/wiki/Q167555"],
  }),
  exif: e({
    id: "exif",
    name: "EXIF metadata",
    definition: "Exchangeable Image File Format metadata embedded in photos, including camera settings, date, and GPS.",
    kind: "standard",
    sameAs: ["https://en.wikipedia.org/wiki/Exif", "https://www.wikidata.org/wiki/Q83105"],
  }),
  compression: e({
    id: "compression",
    name: "Image compression",
    definition: "Applying algorithms to reduce the byte size of image data, either losslessly or with acceptable quality loss.",
    kind: "technique",
    sameAs: ["https://en.wikipedia.org/wiki/Image_compression", "https://www.wikidata.org/wiki/Q623279"],
  }),
  base64: e({
    id: "base64",
    name: "Base64",
    definition: "Binary-to-text encoding scheme representing binary data in an ASCII string format.",
    kind: "technique",
    sameAs: ["https://en.wikipedia.org/wiki/Base64", "https://www.wikidata.org/wiki/Q327484"],
  }),
  hashing: e({
    id: "hashing",
    name: "Cryptographic hash",
    definition: "A one-way function that maps data of arbitrary size to a fixed-size string, used for integrity and identity.",
    kind: "technique",
    sameAs: ["https://en.wikipedia.org/wiki/Cryptographic_hash_function", "https://www.wikidata.org/wiki/Q477202"],
  }),
};

export const entity = (id: keyof typeof ENTITIES): EntityRef => ENTITIES[id];
export const entityIds = () => Object.keys(ENTITIES);
