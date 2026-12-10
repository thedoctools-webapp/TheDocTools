// @vitest-environment node
import { describe, expect, it } from "vitest";
import { htmlToMarkdown, isPlainLinkTarget, markdownToHtml } from "./markdownText";
import { InvalidTextInput } from "./textTransform";

describe("markdownToHtml", () => {
  it("reads headings, emphasis, lists and links", async () => {
    const html = await markdownToHtml("# Title\n\nSome **bold** and *italic* text with a [link](https://example.com).\n\n- one\n- two\n");
    expect(html).toBe('<h1>Title</h1>\n<p>Some <strong>bold</strong> and <em>italic</em> text with a <a href="https://example.com">link</a>.</p>\n<ul>\n<li>one</li>\n<li>two</li>\n</ul>\n');
  });
  it("leaves underscores inside words and stars around spaces alone", async () => {
    expect(await markdownToHtml("snake_case_name and 2 * 3 * 4")).toBe("<p>snake_case_name and 2 * 3 * 4</p>\n");
  });
  it("does not read Markdown inside code", async () => {
    expect(await markdownToHtml("Use `**not bold**` here\n\n```js\nconst a = '<b>' // *x*\n```")).toBe('<p>Use <code>**not bold**</code> here</p>\n<pre><code class="language-js">const a = &#39;&lt;b&gt;&#39; // *x*\n</code></pre>\n');
  });
  it("builds tables with alignment, ordered lists, quotes, rules and strike-through", async () => {
    const html = await markdownToHtml("| a | b |\n|---|:-:|\n| 1 | 2 |\n\n3. three\n4. four\n\n> quoted\n\n---\n\n~~gone~~");
    expect(html).toContain('<th align="center">b</th>');
    expect(html).toContain('<ol start="3">\n<li>three</li>\n<li>four</li>\n</ol>');
    expect(html).toContain("<blockquote>\n<p>quoted</p>\n</blockquote>");
    expect(html).toContain("<hr>");
    expect(html).toContain("<del>gone</del>");
  });
  it("joins a paragraph's lines unless line breaks are asked for", async () => {
    expect(await markdownToHtml("one\ntwo")).toBe("<p>one\ntwo</p>\n");
    expect(await markdownToHtml("one\ntwo", { rawHtml: "keep", lineBreaks: true })).toBe("<p>one<br>two</p>\n");
  });
  it("escapes characters that would otherwise be read as HTML", async () => {
    expect(await markdownToHtml("a < b & c > d")).toBe("<p>a &lt; b &amp; c &gt; d</p>\n");
  });
  it("passes written HTML through by default and shows it as text when asked", async () => {
    const source = "<script>alert(1)</script>\n\nHello <b onclick=\"x()\">there</b>";
    expect(await markdownToHtml(source)).toContain("<script>alert(1)</script>");
    const safe = await markdownToHtml(source, { rawHtml: "escape", lineBreaks: false });
    expect(safe).not.toMatch(/<script|<b /);
    expect(safe).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(safe).toContain("&lt;b onclick=&quot;x()&quot;&gt;there&lt;/b&gt;");
  });
  it("keeps script links as typed text when HTML is shown as text", async () => {
    const safe = await markdownToHtml("[x](javascript:alert(1)) [y](JAVA&#115;CRIPT:alert(1)) ![p](data:text/html,x) [ok](/page) [mail](mailto:a@b.co)", { rawHtml: "escape", lineBreaks: false });
    expect(safe).not.toMatch(/href="\s*java/i);
    expect(safe).not.toContain("<img");
    expect(safe).toContain("[x](javascript:alert(1))");
    expect(safe).toContain('<a href="/page">ok</a>');
    expect(safe).toContain('<a href="mailto:a@b.co">mail</a>');
  });
  it("refuses empty input", async () => {
    await expect(markdownToHtml("  \n")).rejects.toBeInstanceOf(InvalidTextInput);
  });
});

describe("isPlainLinkTarget", () => {
  it("accepts web, mail, phone and same-site addresses only", () => {
    for (const ok of ["https://a.b", "HTTP://a.b", "mailto:a@b.co", "tel:+123", "/x", "#top", "page.html", "../a?b=c:d"]) expect(isPlainLinkTarget(ok), ok).toBe(true);
    for (const bad of ["javascript:alert(1)", " java\tscript:alert(1)", "data:text/html,x", "vbscript:x", "file:///etc/passwd", "\u0001javascript:x", "java&#115;cript:x", "&#x6A;avascript:x", "javascript&colon;x", "java&#115cript:x"]) expect(isPlainLinkTarget(bad), bad).toBe(false);
  });
});

describe("htmlToMarkdown", () => {
  it("writes headings, emphasis, links and pictures", async () => {
    expect(await htmlToMarkdown('<h1>Hello</h1><p><strong>Bold</strong> and <em>italic</em> with <a href="https://example.com" title="t">a link</a> and <img src="a.png" alt="A">.</p>'))
      .toBe('# Hello\n\n**Bold** and *italic* with [a link](https://example.com "t") and ![A](a.png).');
  });
  it("reads tags whatever their case, attributes or nesting", async () => {
    expect(await htmlToMarkdown('<H2 class="x">Title</H2>\n<p>one <B>two <i>three</i></B></p>')).toBe("## Title\n\none **two *three***");
  });
  it("leaves scripts, styles and embedded pages out entirely", async () => {
    const md = await htmlToMarkdown("<html><head><title>T</title><style>p{color:red}</style></head><body><p>Text</p><script>steal()</script><noscript>no</noscript><iframe src='x'>frame</iframe></body></html>");
    expect(md).toBe("Text");
  });
  it("escapes characters that Markdown would read as marks", async () => {
    expect(await htmlToMarkdown("<p>2 * 3 * 4 and _under_ and [not a link] and # not a heading</p><p>1. not a list</p>")).toBe("2 \\* 3 \\* 4 and \\_under\\_ and \\[not a link\\] and # not a heading\n\n1\\. not a list");
  });
  it("writes nested and numbered lists with one space after the mark", async () => {
    expect(await htmlToMarkdown("<ul><li>one<ul><li>inner</li></ul></li><li>two</li></ul><ol start='3'><li>three</li><li>four</li></ol>")).toBe("- one\n  - inner\n- two\n\n3. three\n4. four");
    expect(await htmlToMarkdown("<ul><li>a</li></ul>", { headings: "atx", bullet: "*", links: "inlined" })).toBe("* a");
  });
  it("writes tables, code blocks with their language, quotes and line breaks", async () => {
    const md = await htmlToMarkdown('<table><thead><tr><th>Name</th><th>Note</th></tr></thead><tbody><tr><td>A|B</td><td>x</td></tr></tbody></table><pre><code class="language-js">let a = "*";\n  b();\n</code></pre><blockquote><p>quoted</p></blockquote><p>one<br>two</p><p><del>gone</del></p>');
    expect(md).toContain("| Name | Note |\n| --- | --- |\n| A\\|B | x   |");
    expect(md).toContain('```js\nlet a = "*";\n  b();\n```');
    expect(md).toContain("> quoted");
    expect(md).toContain("one  \ntwo");
    expect(md).toContain("~~gone~~");
  });
  it("keeps marks Markdown cannot write as HTML and drops layout tags but not their text", async () => {
    expect(await htmlToMarkdown('<div class="box"><span style="color:red">H<sub>2</sub>O</span> press <kbd>Ctrl</kbd></div>')).toBe("H<sub>2</sub>O press <kbd>Ctrl</kbd>");
  });
  it("offers underlined headings and reference links", async () => {
    expect(await htmlToMarkdown('<h1>T</h1><p><a href="https://a.b">x</a></p>', { headings: "setext", bullet: "-", links: "referenced" })).toBe("T\n=\n\n[x][1]\n\n[1]: https://a.b");
  });
  it("decodes entities", async () => {
    expect(await htmlToMarkdown("<p>caf&eacute; &amp; &lt;tea&gt; &#8364;5</p>")).toBe("café & <tea> €5");
  });
  it("survives a round trip", async () => {
    const md = "# Title\n\nSome **bold** text and `code`.\n\n- one\n- two\n\n1. first\n2. second\n\n> quote\n\n```js\nlet a = 1;\n```";
    expect(await htmlToMarkdown(await markdownToHtml(md))).toBe(md);
  });
  it("refuses empty input and input with no readable text", async () => {
    await expect(htmlToMarkdown(" ")).rejects.toBeInstanceOf(InvalidTextInput);
    await expect(htmlToMarkdown("<script>x()</script>")).rejects.toBeInstanceOf(InvalidTextInput);
  });
});
