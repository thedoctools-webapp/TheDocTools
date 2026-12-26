import { describe, expect, it } from "vitest";
import { contentHead, eligiblePublishedRows } from "./publishedContent";
import { markdownInline, renderEditorialMarkdown, safeEditorialLink } from "./contentMarkdown";

describe("public editorial content", () => {
  const row = { slug: "guide", title: "Guide", status: "published", deleted_at: null, published_at: "2026-01-01T00:00:00Z" };
  it("excludes drafts, deleted records and future publication dates", () => {
    expect(eligiblePublishedRows([row, { ...row, status: "draft" }, { ...row, deleted_at: "2026-01-01" }, { ...row, published_at: "2099-01-01" }], Date.parse("2026-12-26"))).toEqual([row]);
  });
  it("refuses path traversal instead of writing outside the output folder", () => {
    expect(() => eligiblePublishedRows([{ ...row, slug: "../../secret" }])).toThrow("slug");
  });
  it("uses real editorial metadata and author data without fabricated attribution", () => {
    const p = { ...row, excerpt: "An actual excerpt", body_mdx: "Text", updated_at: "2026-02-01T00:00:00Z", reading_time_min: 1, seo_title: "Editorial title", seo_description: null };
    const head = contentHead(p);
    expect(head.title).toBe("Editorial title");
    expect(head.canonical).toBe("https://thedoctools.lovable.app/blog/guide");
    expect(head.jsonLd["@graph"][0]).not.toHaveProperty("author");
    expect(contentHead({ ...p, author: { name: "Actual Author" } }).jsonLd["@graph"][0]).toHaveProperty("author.name", "Actual Author");
    expect(head.jsonLd["@graph"][0]).toHaveProperty("dateModified", p.updated_at);
  });
  it("escapes raw HTML and refuses executable, protocol-relative and backslash links", () => {
    for (const link of ["javascript:alert(1)", "data:text/html,hi", "//evil.example", "/\\evil.example", "https://example.com/\nsecret"]) expect(safeEditorialLink(link)).toBe(false);
    const html = renderEditorialMarkdown('<script>alert(1)</script> [Bad](javascript:evil) **bold** [Tool](/compress-pdf)');
    expect(html).not.toContain("<script>"); expect(html).not.toContain('href="javascript:');
    expect(html).toContain('<a href="/compress-pdf">Tool</a>');
    expect(markdownInline("[Bad](javascript:evil)")).toEqual([{ text: "Bad" }]);
  });
  it("preserves readable paragraphs, headings, lists and tables in crawlable HTML", () => {
    const html = renderEditorialMarkdown("## Heading\n\n- One\n- Two\n\n| A | B |\n|---|---|\n| C | D |");
    expect(html).toContain("<h2>Heading</h2>"); expect(html).toContain("<li>Two</li>"); expect(html).toContain("<td>D</td>");
  });
});