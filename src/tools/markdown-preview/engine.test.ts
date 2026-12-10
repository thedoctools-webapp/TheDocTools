import { describe, expect, it } from "vitest";
import { markdownPage, previewHtml } from "./engine";

describe("Markdown preview", () => {
  it("renders Markdown", async () => {
    const part = await previewHtml("# Title\n\nSome **bold** text.");
    expect(part.html).toContain("<h1>Title</h1>");
    expect(part.html).toContain("<strong>bold</strong>");
    expect(part.title).toBe("Title");
  });
  it("removes scripts, event handlers, script links, styles, classes and form fields", async () => {
    const part = await previewHtml('<script>alert(1)</script>\n\n<img src="data:image/png;base64,AAAA" onerror="alert(2)">\n\n[x](javascript:alert(3))\n\n<style>body{display:none}</style>\n\n<div class="fixed inset-0" id="root" style="position:fixed">cover</div>\n\n<form action="https://evil.test"><input name="q"><button>go</button></form>\n\n<iframe src="https://evil.test"></iframe>');
    expect(part.html).not.toMatch(/<script|onerror|javascript:|<style|class=|id=|style=|<form|<input|<button|<iframe/i);
    expect(part.html).toContain("cover");
  });
  it("does not request pictures from other sites, and shows pictures written into the text", async () => {
    const part = await previewHtml("![A cat](https://tracker.test/cat.png) ![](//x.test/y.gif) ![dot](data:image/png;base64,iVBORw0KGgo=) ![svg](data:image/svg+xml;base64,AAAA)");
    expect(part.picturesHeldBack).toBe(3);
    expect(part.html).not.toMatch(/tracker\.test|x\.test|svg\+xml/);
    expect(part.html).toContain("[picture: A cat]");
    expect(part.html).toContain("[picture: no description]");
    expect(part.html).toContain('src="data:image/png;base64,iVBORw0KGgo="');
  });
  it("opens links in a new tab without handing over the page", async () => {
    expect((await previewHtml("[site](https://example.com)")).html).toContain('<a href="https://example.com" target="_blank" rel="noopener noreferrer">site</a>');
  });
  it("saves a complete page with the first heading as its title, scripts removed and pictures kept", async () => {
    const page = await markdownPage("# Tea & biscuits\n\n![A cat](https://example.com/cat.png)\n\n<script>alert(1)</script>\n\ntext");
    expect(page.startsWith("<!doctype html>\n<html>\n<head>\n<meta charset=\"utf-8\">")).toBe(true);
    expect(page).toContain("<title>Tea &amp; biscuits</title>");
    expect(page).toContain('<img src="https://example.com/cat.png" alt="A cat">');
    expect(page).not.toContain("<script");
    expect(page.endsWith("</body>\n</html>\n")).toBe(true);
  });
  it("uses a plain title when there is no heading", async () => {
    expect(await markdownPage("just text")).toContain("<title>Document</title>");
  });
});
