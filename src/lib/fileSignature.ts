// Magic-byte (file signature) validation. Client-side defense against
// spoofed extensions/MIME types. Reads only the first 16 bytes.

export type DetectedKind =
  | "pdf"
  | "png"
  | "jpeg"
  | "gif"
  | "webp"
  | "zip" // also covers docx/xlsx/pptx/odt (zip containers)
  | "svg"
  | "txt"
  | "csv"
  | "json"
  | "bmp"
  | "tiff"
  | "ico"
  | "heic"
  | "avif"
  | "unknown";

const startsWith = (bytes: Uint8Array, sig: number[]): boolean => {
  if (bytes.length < sig.length) return false;
  for (let i = 0; i < sig.length; i++) if (bytes[i] !== sig[i]) return false;
  return true;
};

export async function detectFileKind(file: File): Promise<DetectedKind> {
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  if (startsWith(head, [0x25, 0x50, 0x44, 0x46])) return "pdf"; // %PDF
  if (startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(head, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(head, [0x47, 0x49, 0x46, 0x38])) return "gif";
  if (startsWith(head, [0x52, 0x49, 0x46, 0x46]) && head[8] === 0x57 && head[9] === 0x45 && head[10] === 0x42 && head[11] === 0x50) return "webp";
  if (startsWith(head, [0x42, 0x4d])) return "bmp"; // BM
  if (startsWith(head, [0x49, 0x49, 0x2a, 0x00]) || startsWith(head, [0x4d, 0x4d, 0x00, 0x2a])) return "tiff";
  if (startsWith(head, [0x00, 0x00, 0x01, 0x00])) return "ico";
  // ISO-BMFF images: "ftyp" at offset 4, brand at 8.
  if (head[4] === 0x66 && head[5] === 0x74 && head[6] === 0x79 && head[7] === 0x70) {
    const brand = String.fromCharCode(head[8], head[9], head[10], head[11]).toLowerCase();
    if (brand.startsWith("avi")) return "avif";
    if (["heic", "heix", "hevc", "hevx", "heim", "heis", "mif1", "msf1"].includes(brand)) return "heic";
  }
  if (startsWith(head, [0x50, 0x4b, 0x03, 0x04]) || startsWith(head, [0x50, 0x4b, 0x05, 0x06]) || startsWith(head, [0x50, 0x4b, 0x07, 0x08])) return "zip";

  // Text-based detection (SVG / JSON / CSV / TXT) — sniff first bytes
  const asText = new TextDecoder("utf-8", { fatal: false }).decode(head).trimStart().toLowerCase();
  if (asText.startsWith("<?xml") || asText.startsWith("<svg")) return "svg";
  if (asText.startsWith("{") || asText.startsWith("[")) return "json";

  // Heuristic fall-throughs
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv")) return "csv";
  if (name.endsWith(".txt") || name.endsWith(".md")) return "txt";
  return "unknown";
}

// Given a user-facing accept token list (e.g. ".pdf,.png,image/*") and a
// detected kind, return whether the real bytes match what the tool accepts.
export function kindMatchesAccept(kind: DetectedKind, acceptTokens: string[]): boolean {
  if (acceptTokens.length === 0) return true;
  const norm = acceptTokens.map((t) => t.trim().toLowerCase());
  const has = (t: string) => norm.includes(t);
  const hasStarts = (p: string) => norm.some((t) => t.startsWith(p));

  switch (kind) {
    case "pdf":
      return has(".pdf") || has("application/pdf");
    case "png":
      return has(".png") || has("image/png") || hasStarts("image/");
    case "jpeg":
      return has(".jpg") || has(".jpeg") || has("image/jpeg") || hasStarts("image/");
    case "gif":
      return has(".gif") || has("image/gif") || hasStarts("image/");
    case "webp":
      return has(".webp") || has("image/webp") || hasStarts("image/");
    case "svg":
      return has(".svg") || has("image/svg+xml") || hasStarts("image/");
    case "bmp":
      return has(".bmp") || has("image/bmp") || hasStarts("image/");
    case "tiff":
      return has(".tif") || has(".tiff") || has("image/tiff") || hasStarts("image/");
    case "ico":
      return has(".ico") || has("image/x-icon") || has("image/vnd.microsoft.icon") || hasStarts("image/");
    case "heic":
      return has(".heic") || has(".heif") || has("image/heic") || has("image/heif") || hasStarts("image/");
    case "avif":
      return has(".avif") || has("image/avif") || hasStarts("image/");
    case "zip":
      // Office docs (docx/xlsx/pptx) and archives all share the ZIP signature.
      return (
        has(".zip") ||
        has(".docx") ||
        has(".xlsx") ||
        has(".pptx") ||
        has(".odt") ||
        has(".ods") ||
        has(".odp") ||
        has(".epub") ||
        has("application/zip") ||
        has("application/octet-stream")
      );
    case "json":
      return has(".json") || has("application/json") || has(".txt");
    case "csv":
      return has(".csv") || has("text/csv") || has(".txt");
    case "txt":
      return has(".txt") || has(".md") || has("text/plain");
    case "unknown":
    default:
      // Allow through when the tool doesn't restrict binary formats.
      return has("*") || hasStarts("*/");
  }
}
