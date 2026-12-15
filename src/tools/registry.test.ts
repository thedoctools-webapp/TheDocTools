// @vitest-environment node
import { describe, expect, it } from "vitest";
import { TOOL_REGISTRY, toolConfigs, toolMenu, toolQaData, toolRoutes, toolSearchIndex, toolSitemapEntries, toolsUsingOutsideServices, outsideServicesSentence } from "./registry";

describe("tool registry", () => {
  it.each(["md5-generator", "sha1-generator", "sha256-generator", "sha512-generator", "password-generator", "json-validator", "json-minifier", "json-to-csv", "json-to-xml", "json-to-yaml", "json-to-base64", "url-encoder", "url-decoder", "base64-encoder", "base64-decoder", "html-encoder", "html-decoder", "string-escape", "string-unescape", "unicode-escape", "unicode-unescape", "slugify-text", "text-reverser", "line-sorter", "word-counter", "case-converter", "remove-duplicate-lines", "sentence-counter", "text-sorter", "remove-extra-spaces", "remove-duplicate-words", "text-repeater", "text-to-list", "list-to-text", "character-counter", "jwt-decoder", "query-string-parser", "query-string-builder", "uuid-generator", "percentage-calculator", "bmi-calculator", "average-calculator", "discount-calculator", "tip-calculator", "loan-calculator", "age-calculator", "date-difference-calculator", "time-duration-calculator"])("registers %s across app discovery and QA", (slug) => {
    const config = toolConfigs.find((item) => item.slug === slug);
    expect(config).toBeDefined();
    expect(toolRoutes.filter((route) => route.path === `/${slug}`)).toHaveLength(1);
    expect(toolSearchIndex.some((item) => item.slug === slug && item.href === `/${slug}`)).toBe(true);
    expect(toolSitemapEntries.filter((item) => item.path === `/${slug}`)).toHaveLength(1);
    // Font Pairing loads fonts from Google Fonts and the two speech tools use the browser's speech services, so these three are not fully local.
    expect(toolQaData.some((item) => item.slug === slug && item.privacy === (["font-pairing-visualizer", "text-to-speech", "speech-to-text"].includes(slug) ? "hybrid" : "local"))).toBe(true);
    expect(TOOL_REGISTRY.filter((item) => item.config.slug === slug)).toHaveLength(1);
  });

  it("includes the hash generators in the Hash & Security menu", () => {
    const slugs = toolMenu["Hash & Security"]?.map((tool) => tool.href) ?? [];
    expect(slugs).toContain("/sha1-generator");
    expect(slugs).toContain("/sha256-generator");
    expect(slugs).toContain("/sha512-generator");
    expect(slugs).toContain("/md5-generator");
    expect(slugs).toContain("/password-generator");
  });

  it("includes the JSON tools in the JSON Tools menu", () => {
    const slugs = toolMenu["JSON Tools"]?.map((tool) => tool.href) ?? [];
    expect(slugs).toContain("/json-validator");
    expect(slugs).toContain("/json-minifier");
    expect(slugs).toContain("/json-to-csv");
    expect(slugs).toContain("/json-to-xml");
    expect(slugs).toContain("/json-to-yaml");
    expect(slugs).toContain("/json-to-base64");
  });

  it("includes URL encoding tools in the Encoding Tools menu", () => {
    const slugs = toolMenu["Encoding Tools"]?.map((tool) => tool.href) ?? [];
    expect(slugs).toContain("/url-encoder");
    expect(slugs).toContain("/url-decoder");
    expect(slugs).toContain("/base64-encoder");
    expect(slugs).toContain("/base64-decoder");
    expect(slugs).toContain("/html-encoder");
    expect(slugs).toContain("/html-decoder");
  });

  it("includes developer codecs in the Advanced Developer menu", () => {
    const slugs = toolMenu["Advanced Developer"]?.map((tool) => tool.href) ?? [];
    expect(slugs).toContain("/string-escape");
    expect(slugs).toContain("/string-unescape");
    expect(slugs).toContain("/unicode-escape");
    expect(slugs).toContain("/unicode-unescape");
    expect(slugs).toContain("/slugify-text");
    expect(slugs).toContain("/jwt-decoder");
    expect(slugs).toContain("/query-string-parser");
    expect(slugs).toContain("/query-string-builder");
    expect(toolMenu["Hash & Security"]?.map((tool) => tool.href) ?? []).toContain("/uuid-generator");
  });

  it("includes text tools in the Text Processing menu", () => {
    const slugs = toolMenu["Text Processing"]?.map((tool) => tool.href) ?? [];
    expect(slugs).toContain("/text-reverser");
    expect(slugs).toContain("/line-sorter");
  });

  it("includes migrated calculators in the Calculators menu", () => {
    const slugs = toolMenu.Calculators?.map((tool) => tool.href) ?? [];
    expect(slugs).toContain("/percentage-calculator");
    expect(slugs).toContain("/bmi-calculator");
    expect(slugs).toContain("/average-calculator");
    expect(slugs).toContain("/discount-calculator");
    expect(slugs).toContain("/tip-calculator");
    expect(slugs).toContain("/loan-calculator");
    expect(slugs).toContain("/age-calculator");
    expect(slugs).toContain("/date-difference-calculator");
    expect(slugs).toContain("/time-duration-calculator");
    for (const slug of ["emi-calculator", "mortgage-calculator", "roi-calculator", "break-even-calculator", "sales-tax-calculator", "fuel-cost-calculator", "compound-interest-calculator", "profit-margin-calculator"]) expect(slugs).toContain(`/${slug}`);
  });

  it.each(["emi-calculator", "mortgage-calculator", "roi-calculator", "break-even-calculator", "sales-tax-calculator", "fuel-cost-calculator", "compound-interest-calculator", "profit-margin-calculator"])("registers finance calculator %s across discovery and QA", (slug) => {
    expect(toolConfigs.some((item) => item.slug === slug)).toBe(true);
    expect(toolRoutes.filter((route) => route.path === `/${slug}`)).toHaveLength(1);
    expect(toolSearchIndex.some((item) => item.slug === slug && item.href === `/${slug}`)).toBe(true);
    expect(toolSitemapEntries.filter((item) => item.path === `/${slug}`)).toHaveLength(1);
    // Font Pairing loads fonts from Google Fonts and the two speech tools use the browser's speech services, so these three are not fully local.
    expect(toolQaData.some((item) => item.slug === slug && item.privacy === (["font-pairing-visualizer", "text-to-speech", "speech-to-text"].includes(slug) ? "hybrid" : "local"))).toBe(true);
    expect(TOOL_REGISTRY.filter((item) => item.config.slug === slug)).toHaveLength(1);
  });

  it("includes Word Counter in the Text Tools menu", () => {
    const slugs = toolMenu["Text Tools"]?.map((tool) => tool.href) ?? [];
    expect(slugs).toContain("/word-counter");
    expect(slugs).toContain("/case-converter");
    expect(slugs).toContain("/remove-duplicate-lines");
    expect(toolMenu["Text Utilities"]?.map((tool) => tool.href) ?? []).toContain("/sentence-counter");
    expect(toolMenu["Text Utilities"]?.map((tool) => tool.href) ?? []).toContain("/text-sorter");
    expect(toolMenu["Text Utilities"]?.map((tool) => tool.href) ?? []).toContain("/remove-extra-spaces");
    expect(toolMenu["Text Utilities"]?.map((tool) => tool.href) ?? []).toContain("/remove-duplicate-words");
    expect(toolMenu["Text Utilities"]?.map((tool) => tool.href) ?? []).toContain("/text-repeater");
    expect(toolMenu["Text Utilities"]?.map((tool) => tool.href) ?? []).toContain("/text-to-list");
    expect(toolMenu["Text Utilities"]?.map((tool) => tool.href) ?? []).toContain("/list-to-text");
    expect(toolMenu["Text Utilities"]?.map((tool) => tool.href) ?? []).toContain("/character-counter");
  });

  it("a tool says what leaves the device exactly when it is not fully local", () => {
    for (const config of toolConfigs) expect([config.slug, Boolean(config.outside)]).toEqual([config.slug, config.privacy !== "local"]);
    expect(toolsUsingOutsideServices.map((c) => c.slug).sort()).toEqual(["font-pairing-visualizer", "speech-to-text", "text-to-speech"]);
    expect(outsideServicesSentence()).toContain("Speech to Text");
  });

  it.each(["draw-on-pdf", "batch-pdf-converter", "json-flatten", "json-key-extractor", "json-to-query-string", "yaml-to-json", "yaml-validator", "xml-minifier", "csv-to-xml", "csv-formatter", "tsv-converter", "csv-column-filter", "csv-column-sorter", "csv-duplicate-remover", "csv-row-counter", "xml-formatter", "xml-to-json", "env-to-json", "css-minifier", "sql-minifier", "css-beautifier", "html-minifier", "html-beautifier", "js-minifier", "js-beautifier", "js-obfuscator", "js-deobfuscator", "sql-formatter", "graphql-formatter", "env-file-formatter", "curl-to-fetch", "base58-encoder", "base58-decoder", "hex-text-converter", "binary-text-converter", "text-to-morse", "morse-to-text", "caesar-cipher", "reverse-words", "xor-encrypt", "hmac-generator", "jwt-expiry-checker", "checksum-validator", "random-string-generator", "random-number-generator", "salt-generator", "secure-token-generator", "password-strength-analyzer", "uuid-validator", "random-password-list", "palindrome-checker", "remove-punctuation", "text-prefix-suffix", "text-wrap", "text-to-slug", "text-column-formatter", "title-case-converter", "text-statistics", "word-frequency-analyzer", "keyword-extractor", "reading-time-calculator", "syllable-counter", "sentence-complexity", "keyword-density-analyzer", "text-similarity-checker", "text-encoding-detector", "unicode-inspector", "url-parser", "http-header-parser", "lorem-ipsum-generator", "log-file-formatter", "cron-expression-parser", "css-unit-converter", "timestamp-converter", "currency-converter", "time-zone-converter", "page-speed-estimator", "meta-tag-analyzer", "serp-preview", "robots-txt-tester", "html-sitemap-generator", "css-analyzer", "js-dependency-analyzer", "xml-to-csv", "json-to-table", "unit-converter", "length-converter", "weight-converter", "temperature-converter", "area-converter", "speed-converter", "time-converter", "data-storage-converter", "http-status-lookup", "mime-type-finder", "user-agent-parser", "ip-address-inspector", "color-code-converter", "wcag-color-pair", "color-accessibility-checker", "tint-shade-generator", "color-harmony-generator", "random-color-generator", "css-button-generator", "css-loader-generator", "shadow-layer-generator", "svg-blob-generator", "svg-pattern-generator", "color-palette-generator", "image-color-inverter", "image-edge-detector", "image-histogram", "png-to-jpg", "jpg-to-png", "webp-to-jpg", "webp-to-png", "jpg-to-webp", "png-to-webp", "gif-to-jpg", "bmp-to-png", "image-rotator", "image-flipper", "image-border", "image-transparency-checker", "image-format-detector", "image-dpi-checker", "excel-to-csv", "excel-to-json", "excel-sheet-splitter", "excel-sheet-merger", "excel-formula-extractor", "csv-to-excel", "image-compressor", "jpg-compressor", "png-compressor", "webp-compressor", "image-metadata-viewer", "remove-image-metadata", "image-color-palette", "word-compressor", "ppt-compressor", "bulk-pdf-compression", "markdown-to-html", "html-to-markdown", "markdown-preview", "markdown-table-generator", "text-diff-checker", "unix-time-converter", "http-request-builder", "file-integrity-checker", "scientific-calculator", "qr-code-generator", "barcode-generator", "border-radius-generator", "gradient-generator", "css-shadow-generator", "emoji-picker", "flexbox-playground", "css-grid-generator", "bezier-easing-visualizer", "css-filter-generator", "glassmorphism-generator", "neumorphism-generator", "css-scrollbar-styler", "css-clip-path-generator", "css-reset-generator", "nth-child-visualizer", "css-animation-generator", "css-keyframe-timeline", "css-gradient-animator", "css-card-generator", "image-channel-splitter", "image-gamma", "image-threshold", "image-posterize", "image-color-quantizer", "image-orientation-fixer", "adjust-brightness", "adjust-contrast", "image-saturation", "blur-image", "sharpen-image", "image-pixelate", "image-background-blur", "image-filters", "json-formatter", "regex-tester", "find-and-replace", "svg-path-editor", "svg-polygon-generator", "font-pairing-visualizer", "json-to-excel", "color-blindness-simulator", "image-watermark-previewer", "favicon-preview", "svg-to-png", "svg-to-jpg", "word-to-html", "word-to-txt", "word-to-jpg", "word-to-png", "word-splitter", "word-page-extractor", "ppt-splitter", "ppt-to-images", "image-converter", "heic-to-jpg", "heic-to-png", "image-resizer", "image-upscaler", "image-cropper", "remove-background", "add-text-to-photo", "photo-collage", "instagram-story-maker", "text-to-speech", "speech-to-text", "annotate-pdf", "pdf-markup-tool", "fill-pdf-forms", "create-fillable-pdf", "pdf-to-word", "pdf-to-excel", "pdf-to-ppt", "html-to-pdf", "word-to-pdf", "email-to-pdf", "ppt-to-pdf", "excel-to-pdf"])("registers data tool %s once across discovery", (slug) => {
    expect(toolRoutes.filter((route) => route.path === `/${slug}`)).toHaveLength(1);
    expect(toolSearchIndex.some((item) => item.slug === slug && item.href === `/${slug}`)).toBe(true);
    expect(toolSitemapEntries.filter((item) => item.path === `/${slug}`)).toHaveLength(1);
    // Font Pairing loads fonts from Google Fonts and the two speech tools use the browser's speech services, so these three are not fully local.
    expect(toolQaData.some((item) => item.slug === slug && item.privacy === (["font-pairing-visualizer", "text-to-speech", "speech-to-text"].includes(slug) ? "hybrid" : "local"))).toBe(true);
    expect(TOOL_REGISTRY.filter((item) => item.config.slug === slug)).toHaveLength(1);
  });
});
