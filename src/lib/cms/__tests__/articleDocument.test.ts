// @vitest-environment node
import { describe, expect, it } from "vitest";
import { isSafeContentUrl, parseArticleDocument } from "../articleDocument";

const id = "00000000-0000-4000-8000-000000000001";
const paragraph = { id, type: "paragraph", content: "中文 café 👩🏽‍💻 <script>alert(1)</script>" };

describe("portable article document contract", () => {
  it("preserves Unicode and literal text without executing or rewriting it", () => {
    const document = { schemaVersion: 1, blocks: [paragraph] };
    expect(parseArticleDocument(JSON.parse(JSON.stringify(document)))).toEqual(document);
  });
  it("requires the supported schema version", () => {
    expect(() => parseArticleDocument({ schemaVersion: 2, blocks: [] })).toThrow();
  });
  it("requires stable UUID block identifiers", () => {
    expect(() => parseArticleDocument({ schemaVersion: 1, blocks: [{ ...paragraph, id: "temporary" }] })).toThrow();
  });
  it("rejects duplicate block identifiers", () => {
    expect(() => parseArticleDocument({ schemaVersion: 1, blocks: [paragraph, paragraph] })).toThrow();
  });
  it("rejects unknown block types", () => {
    expect(() => parseArticleDocument({ schemaVersion: 1, blocks: [{ id, type: "script", content: "alert(1)" }] })).toThrow();
  });
  it("rejects arbitrary HTML attributes instead of silently accepting them", () => {
    expect(() => parseArticleDocument({ schemaVersion: 1, blocks: [{ ...paragraph, html: "<img onerror=alert(1)>" }] })).toThrow();
  });
  it("limits headings to H1 through H6", () => {
    expect(() => parseArticleDocument({ schemaVersion: 1, blocks: [{ id, type: "heading", level: 7, content: "Title" }] })).toThrow();
  });
  it("requires image alt text, allowing explicitly decorative empty text", () => {
    const image = { id, type: "image", src: "/images/article.webp" };
    expect(() => parseArticleDocument({ schemaVersion: 1, blocks: [image] })).toThrow();
    expect(parseArticleDocument({ schemaVersion: 1, blocks: [{ ...image, alt: "" }] }).blocks).toHaveLength(1);
  });
  it.each(["javascript:alert(1)", "data:text/html,hi", "//evil.example", "/\\evil.example", "https://example.com\n", "https://example.com/a b"])("rejects unsafe URL %s", (src) => {
    expect(() => parseArticleDocument({ schemaVersion: 1, blocks: [{ id, type: "image", src, alt: "Image" }] })).toThrow();
  });
  it.each(["https://example.com/image.webp", "/blog/example", "#section"])("allows content URL %s", (value) => {
    expect(isSafeContentUrl(value)).toBe(true);
  });
  it("bounds article block count", () => {
    expect(() => parseArticleDocument({ schemaVersion: 1, blocks: Array(1001).fill(paragraph) })).toThrow();
  });
  it("bounds individual content length", () => {
    expect(() => parseArticleDocument({ schemaVersion: 1, blocks: [{ ...paragraph, content: "a".repeat(100001) }] })).toThrow();
  });
  it("bounds total serialized document size even when each block fits", () => {
    const blocks = Array.from({ length: 21 }, (_, index) => ({
      ...paragraph,
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      content: "a".repeat(100_000),
    }));
    expect(() => parseArticleDocument({ schemaVersion: 1, blocks })).toThrow(/draft size limit/);
  });
});