// The bundled fonts the PDF text writer uses when a document holds letters the PDF built-in fonts lack. They are
// fetched from this site's own /fonts folder only when a document needs them; nothing is sent anywhere.
export type FontStyle = "regular" | "bold" | "italic" | "boldItalic" | "mono";
export type FontLoader = (file: string) => Promise<Uint8Array>;

/** Latin with every accent, Greek and Cyrillic. */
export const WIDE_FONT_FILES: Record<FontStyle, string> = {
  regular: "NotoSans-Regular.ttf",
  bold: "NotoSans-Bold.ttf",
  italic: "NotoSans-Italic.ttf",
  boldItalic: "NotoSans-BoldItalic.ttf",
  mono: "NotoSansMono-Regular.ttf",
};

/** Fonts for other writing systems. One without a bold file is drawn bolder with an outline. */
export type ScriptFont = "arabic" | "hebrew" | "devanagari" | "chinese" | "japanese" | "korean" | "symbols" | "math" | "emoji";
export const SCRIPT_FONT_FILES: Record<ScriptFont, { regular: string; bold?: string; /** Letters are joined and placed by the shaper. */ shaped: boolean; /** Drawn larger by this factor, for a font whose letters are small beside Latin text. */ scale?: number }> = {
  arabic: { regular: "NotoNaskhArabic-Regular.ttf", bold: "NotoNaskhArabic-Bold.ttf", shaped: true, scale: 1.2 },
  hebrew: { regular: "NotoSansHebrew-Regular.ttf", bold: "NotoSansHebrew-Bold.ttf", shaped: true },
  devanagari: { regular: "NotoSansDevanagari-Regular.ttf", bold: "NotoSansDevanagari-Bold.ttf", shaped: true },
  chinese: { regular: "NotoSansSC-Regular.ttf", shaped: false },
  japanese: { regular: "NotoSansJP-Regular.ttf", shaped: false },
  korean: { regular: "NotoSansKR-Regular.ttf", shaped: false },
  symbols: { regular: "NotoSansSymbols2-Regular.ttf", shaped: false },
  math: { regular: "NotoSansMath-Regular.ttf", shaped: false },
  emoji: { regular: "NotoEmoji-Regular.ttf", shaped: true },
};
export const SHAPER_FILE = "hb-shape.wasm";
export const SUBSETTER_FILE = "hb-subset.wasm";

export const FONT_COVERAGE_HINT = "The PDF fonts hold Latin, Greek, Cyrillic, Arabic (with Urdu and Persian), Hebrew, Hindi (Devanagari), Chinese, Japanese and Korean writing, common symbols and one-colour emoji. Other writing, such as Thai, Bengali or Tamil, cannot be drawn.";

export class FontUnavailable extends Error { constructor() { super("A font this document needs could not be loaded. Check your connection and try again."); this.name = "FontUnavailable"; } }

/** Reads a font file from this site's own /fonts folder. */
export const browserFontLoader: FontLoader = async (file) => {
  const response = await fetch(`${import.meta.env.BASE_URL}fonts/${file}`);
  if (!response.ok) throw new FontUnavailable();
  const bytes = new Uint8Array(await response.arrayBuffer());
  // A missing file can come back as the app's own page; a font never starts with "<".
  if (bytes.length < 1000 || bytes[0] === 0x3c) throw new FontUnavailable();
  return bytes;
};
