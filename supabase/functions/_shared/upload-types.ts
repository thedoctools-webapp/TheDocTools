// Which files may be uploaded. A file is accepted only when its name ends in a
// listed extension, it is stored under that extension's one content type, and
// its first bytes look like that kind of file. Anything not listed is refused.

type Kind = "pdf" | "zip" | "ole" | "rtf" | "text" | "png" | "jpeg" | "gif" | "webp" | "bmp" | "tiff" | "isobmff";

const TYPES: Record<string, { mime: string; kind: Kind }> = {
  pdf: { mime: "application/pdf", kind: "pdf" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", kind: "zip" },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", kind: "zip" },
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", kind: "zip" },
  odt: { mime: "application/vnd.oasis.opendocument.text", kind: "zip" },
  ods: { mime: "application/vnd.oasis.opendocument.spreadsheet", kind: "zip" },
  odp: { mime: "application/vnd.oasis.opendocument.presentation", kind: "zip" },
  zip: { mime: "application/zip", kind: "zip" },
  doc: { mime: "application/msword", kind: "ole" },
  xls: { mime: "application/vnd.ms-excel", kind: "ole" },
  ppt: { mime: "application/vnd.ms-powerpoint", kind: "ole" },
  rtf: { mime: "application/rtf", kind: "rtf" },
  txt: { mime: "text/plain", kind: "text" },
  md: { mime: "text/markdown", kind: "text" },
  csv: { mime: "text/csv", kind: "text" },
  tsv: { mime: "text/tab-separated-values", kind: "text" },
  json: { mime: "application/json", kind: "text" },
  xml: { mime: "application/xml", kind: "text" },
  png: { mime: "image/png", kind: "png" },
  jpg: { mime: "image/jpeg", kind: "jpeg" },
  jpeg: { mime: "image/jpeg", kind: "jpeg" },
  gif: { mime: "image/gif", kind: "gif" },
  webp: { mime: "image/webp", kind: "webp" },
  bmp: { mime: "image/bmp", kind: "bmp" },
  tif: { mime: "image/tiff", kind: "tiff" },
  tiff: { mime: "image/tiff", kind: "tiff" },
  heic: { mime: "image/heic", kind: "isobmff" },
  heif: { mime: "image/heif", kind: "isobmff" },
  avif: { mime: "image/avif", kind: "isobmff" },
};

/** Content types the upload folders accept; storage itself refuses any other. */
export const ALLOWED_UPLOAD_MIME_TYPES: readonly string[] = [...new Set(Object.values(TYPES).map((t) => t.mime))].sort();

/** How many leading bytes `uploadSignatureMatches` needs. */
export const SIGNATURE_BYTES = 16;

function extensionOf(filename: unknown): string | null {
  if (typeof filename !== "string") return null;
  const dot = filename.lastIndexOf(".");
  if (dot <= 0 || dot === filename.length - 1) return null;
  return filename.slice(dot + 1).toLowerCase();
}

/** The one content type an allowed file is stored under; null when the file type is not allowed. */
export function allowedUploadType(filename: unknown): { extension: string; mime: string } | null {
  const extension = extensionOf(filename);
  const entry = extension ? TYPES[extension] : undefined;
  return entry && extension ? { extension, mime: entry.mime } : null;
}

const starts = (bytes: Uint8Array, sig: number[], at = 0) =>
  bytes.length >= at + sig.length && sig.every((b, i) => bytes[at + i] === b);
const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));

/** True when the first bytes of the stored file fit the kind its name claims. */
export function uploadSignatureMatches(filename: unknown, head: Uint8Array): boolean {
  const extension = extensionOf(filename);
  const entry = extension ? TYPES[extension] : undefined;
  if (!entry) return false;
  switch (entry.kind) {
    case "pdf": return starts(head, ascii("%PDF-"));
    case "zip": return starts(head, [0x50, 0x4b, 0x03, 0x04]);
    case "ole": return starts(head, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    case "rtf": return starts(head, ascii("{\\rtf"));
    case "png": return starts(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "jpeg": return starts(head, [0xff, 0xd8, 0xff]);
    case "gif": return starts(head, ascii("GIF87a")) || starts(head, ascii("GIF89a"));
    case "webp": return starts(head, ascii("RIFF")) && starts(head, ascii("WEBP"), 8);
    case "bmp": return starts(head, ascii("BM"));
    case "tiff": return starts(head, [0x49, 0x49, 0x2a, 0x00]) || starts(head, [0x4d, 0x4d, 0x00, 0x2a]);
    case "isobmff": return starts(head, ascii("ftyp"), 4);
    // Plain text has no marker: refuse the control bytes that only binary files carry.
    case "text": return head.every((b) => b >= 0x20 || b === 0x09 || b === 0x0a || b === 0x0d);
  }
}
