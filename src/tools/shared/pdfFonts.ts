// The bundled fonts the PDF text writer switches to when a document holds letters the PDF built-in fonts lack
// (Latin with every accent, Greek, Cyrillic). They are fetched from this site only when needed; nothing is sent.
export type FontStyle = "regular" | "bold" | "italic" | "boldItalic" | "mono";
export type FontLoader = (file: string) => Promise<Uint8Array>;

export const WIDE_FONT_FILES: Record<FontStyle, string> = {
  regular: "NotoSans-Regular.ttf",
  bold: "NotoSans-Bold.ttf",
  italic: "NotoSans-Italic.ttf",
  boldItalic: "NotoSans-BoldItalic.ttf",
  mono: "NotoSansMono-Regular.ttf",
};

export const FONT_COVERAGE_HINT = "The PDF fonts hold Latin, Greek and Cyrillic letters, numbers and common symbols. Arabic, Hebrew, Indian, Chinese, Japanese and Korean writing and emoji cannot be drawn.";

export class FontUnavailable extends Error { constructor() { super("The font for accented and non-Latin letters could not be loaded. Check your connection and try again."); this.name = "FontUnavailable"; } }

/** Reads a font file from this site's own /fonts folder. */
export const browserFontLoader: FontLoader = async (file) => {
  const response = await fetch(`${import.meta.env.BASE_URL}fonts/${file}`);
  if (!response.ok) throw new FontUnavailable();
  const bytes = new Uint8Array(await response.arrayBuffer());
  // A missing file can come back as the app's own page; a font never starts with "<".
  if (bytes.length < 1000 || bytes[0] === 0x3c) throw new FontUnavailable();
  return bytes;
};
