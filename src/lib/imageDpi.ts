export interface ImageDpi { dpiX: number; dpiY: number; source: "JFIF" | "EXIF" | "PNG" }

const ascii = (view: DataView, at: number, length: number) => {
  let text = "";
  for (let i = 0; i < length && at + i < view.byteLength; i++) text += String.fromCharCode(view.getUint8(at + i));
  return text;
};

/** EXIF resolution from the TIFF block inside a JPEG APP1 segment. */
function exifDpi(view: DataView, tiff: number, end: number): ImageDpi | null {
  if (tiff + 8 > end) return null;
  const order = ascii(view, tiff, 2);
  if (order !== "II" && order !== "MM") return null;
  const little = order === "II";
  const ifd = tiff + view.getUint32(tiff + 4, little);
  if (ifd + 2 > end) return null;
  const count = view.getUint16(ifd, little);
  let x = 0, y = 0, unit = 2;
  const rational = (entry: number) => {
    const at = tiff + view.getUint32(entry + 8, little);
    if (at + 8 > end) return 0;
    const bottom = view.getUint32(at + 4, little);
    return bottom ? view.getUint32(at, little) / bottom : 0;
  };
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > end) break;
    const tag = view.getUint16(entry, little);
    if (tag === 0x011a) x = rational(entry);
    if (tag === 0x011b) y = rational(entry);
    if (tag === 0x0128) unit = view.getUint16(entry + 8, little);
  }
  if (!(x > 0)) return null;
  if (!(y > 0)) y = x;
  const scale = unit === 3 ? 2.54 : unit === 2 ? 1 : 0;
  return scale ? { dpiX: Math.round(x * scale), dpiY: Math.round(y * scale), source: "EXIF" } : null;
}

/**
 * Reads the DPI a JPEG or PNG declares. Returns null when the file declares none:
 * a JFIF density with unit 0 or a PNG pHYs with unit 0 is only a pixel shape, not a DPI.
 */
export function readImageDpi(buffer: ArrayBuffer): ImageDpi | null {
  const view = new DataView(buffer);
  if (view.byteLength < 12) return null;

  if (view.getUint16(0) === 0xffd8) {
    let jfif: ImageDpi | null = null;
    let exif: ImageDpi | null = null;
    let offset = 2;
    while (offset + 4 <= view.byteLength && view.getUint8(offset) === 0xff) {
      const marker = view.getUint8(offset + 1);
      if (marker === 0xda || marker === 0xd9) break;
      const length = view.getUint16(offset + 2);
      const body = offset + 4;
      const end = Math.min(offset + 2 + length, view.byteLength);
      if (marker === 0xe0 && ascii(view, body, 5) === "JFIF\0" && body + 12 <= end) {
        const units = view.getUint8(body + 7);
        const x = view.getUint16(body + 8);
        const y = view.getUint16(body + 10);
        const scale = units === 1 ? 1 : units === 2 ? 2.54 : 0;
        if (scale && x > 0 && y > 0) jfif = { dpiX: Math.round(x * scale), dpiY: Math.round(y * scale), source: "JFIF" };
      }
      if (marker === 0xe1 && ascii(view, body, 6) === "Exif\0\0") exif = exifDpi(view, body + 6, end);
      if (length < 2) break;
      offset += 2 + length;
    }
    return exif ?? jfif;
  }

  if (view.getUint32(0) === 0x89504e47) {
    let offset = 8;
    while (offset + 12 <= view.byteLength) {
      const length = view.getUint32(offset);
      const type = ascii(view, offset + 4, 4);
      if (type === "pHYs" && offset + 17 <= view.byteLength) {
        const x = view.getUint32(offset + 8);
        const y = view.getUint32(offset + 12);
        if (view.getUint8(offset + 16) !== 1 || x === 0 || y === 0) return null;
        return { dpiX: Math.round(x * 0.0254), dpiY: Math.round(y * 0.0254), source: "PNG" };
      }
      if (type === "IDAT" || type === "IEND") break;
      offset += 12 + length;
    }
  }
  return null;
}
