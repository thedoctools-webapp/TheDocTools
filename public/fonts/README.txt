Noto Sans and Noto Sans Mono, static instances made from the Noto variable fonts.
Copyright The Noto Project Authors (https://github.com/notofonts). Licensed under the SIL Open Font License, Version 1.1 (https://openfontlicense.org).
Used by the PDF text writer (src/tools/shared/pdfFonts.ts) when a document holds letters the PDF built-in fonts lack.

Also in this folder, all fetched only when a document needs them:
Noto Naskh Arabic, Noto Sans Hebrew, Noto Sans Devanagari, Noto Sans SC, Noto Sans JP, Noto Sans KR, Noto Emoji,
Noto Sans Symbols 2 and Noto Sans Math (static instances; the last two converted to TrueType outlines).
Copyright The Noto Project Authors. SIL Open Font License, Version 1.1.
hb-shape.wasm and hb-subset.wasm are HarfBuzz builds from the harfbuzzjs package (MIT licence, https://github.com/harfbuzz/harfbuzzjs).
They join and place letters and cut a font down to the characters a document uses, on the device.
The Chinese, Japanese and Korean files hold every character of the originals but no alternate glyph tables or hinting, to stay under the repository's file size limit.
