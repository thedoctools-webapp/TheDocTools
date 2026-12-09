// @vitest-environment node
import { describe, expect, it } from "vitest";
import { decodeHtmlEntities } from "./htmlEntityCodec";
import { metaReport, readMetaTags } from "../meta-tag-analyzer/engine";
import { displayAddress, serpReport } from "../serp-preview/engine";
import { parseRobots, patternMatches, robotsReport, testRobots } from "../robots-txt-tester/engine";
import { buildSitemap } from "../html-sitemap-generator/engine";
import { analyzeCss, cssReport } from "../css-analyzer/engine";
import { classifyImport, dependencyReport, findImports } from "../js-dependency-analyzer/engine";
import { xmlToCsv } from "../xml-to-csv/engine";
import { jsonToTable } from "../json-to-table/engine";

describe("HTML character names", () => {
  it("decodes accented and Greek letters, and leaves unknown names as written", () => {
    expect(decodeHtmlEntities("Caf&eacute; &Uuml;ber &alpha;&Omega; &nbsp;&yuml; &notaname; &constructor;")).toBe("Café Über αΩ \u00a0ÿ &notaname; &constructor;");
  });
});

describe("meta tag analyzer", () => {
  const html = `<html lang="en"><head><meta charset="utf-8"><title>Tom &amp; Jo\n  Shop</title>
    <!-- <meta name="description" content="hidden"> -->
    <script>var t = '<title>fake</title>';</script>
    <META NAME="Description" CONTENT="Caf&eacute; menu"><link rel="canonical" href="https://example.com/">
    <meta property="og:title" content="Shop"><meta name="twitter:card" content="summary"><meta name="robots" content="noindex, follow">
    </head><body><svg><title>icon</title></svg></body></html>`;
  it("reads tags without counting comments, scripts or SVG titles", () => {
    const found = readMetaTags(html);
    expect(found.titles).toEqual(["Tom & Jo Shop"]);
    expect(found.metas.find((m) => m.key === "Description")?.content).toBe("Café menu");
    expect(found.canonicals).toEqual(["https://example.com/"]);
    expect(found.charset).toBe("utf-8");
    expect(found.language).toBe("en");
  });
  it("reports lengths and what to check, with no pass or fail on length", () => {
    const report = metaReport(html);
    expect(report).toContain("Title: Tom & Jo Shop (13 characters)");
    expect(report).toContain("Description: Café menu (9 characters)");
    expect(report).toContain("Open Graph (1):\nog:title: Shop");
    expect(report).toContain("Twitter (1):\ntwitter:card: summary");
    expect(report).toContain("- No viewport meta tag was found");
    expect(report).toContain("(noindex)");
    expect(report).not.toMatch(/too long|OK\b/i);
  });
  it("flags repeated titles and refuses text with no tags", () => {
    expect(metaReport("<title>a</title><title>b</title>")).toContain("2 title tags were found");
    expect(() => metaReport("just words")).toThrow("No title, meta or canonical");
  });
});

describe("SERP preview", () => {
  it("keeps a | in the title and shows the address as site and folders", () => {
    const report = serpReport({ title: "PDF Tools | DocTools", url: "https://example.com/tools/merge%20pdf?ref=1", description: "Merge files." });
    expect(report).toContain("Title: PDF Tools | DocTools\nTitle length: 20 characters");
    expect(report).toContain("Address shown: https://example.com › tools › merge pdf");
    expect(report).toContain("Description length: 12 characters");
    expect(report).not.toMatch(/too long/i);
  });
  it("needs a title and a full address", () => {
    expect(() => serpReport({ title: " ", url: "https://a.com", description: "" })).toThrow("title");
    expect(() => displayAddress("example.com")).toThrow("https://");
    expect(() => displayAddress("ftp://example.com")).toThrow("https://");
  });
});

describe("robots.txt tester", () => {
  const file = "# rules\nUser-agent: *\nDisallow: /admin\nAllow: /admin/public\nDisallow: /*.pdf$\nDissallow: /typo\n\nUser-agent: Googlebot\nUser-agent: Bingbot\nDisallow: /private # note\nSitemap: https://example.com/sitemap.xml\n";
  it("lets the longest matching rule win, and Allow win a tie", () => {
    expect(testRobots(file, { path: "/admin/settings", agent: "" }).allowed).toBe(false);
    expect(testRobots(file, { path: "/admin/public/page", agent: "" }).allowed).toBe(true);
    expect(testRobots("User-agent: *\nDisallow: /a\nAllow: /a", { path: "/a", agent: "" }).allowed).toBe(true);
    expect(testRobots(file, { path: "/other", agent: "" }).deciding).toBeNull();
  });
  it("supports * and $ and reads the path from a full address", () => {
    expect(patternMatches("/*.pdf$", "/files/a.pdf")).toBe(true);
    expect(patternMatches("/*.pdf$", "/files/a.pdf?x=1")).toBe(false);
    expect(patternMatches("/a*b*c", "/a1b2c3")).toBe(true);
    expect(patternMatches("/a*b$", "/ab")).toBe(true);
    expect(patternMatches("/ab*b$", "/ab")).toBe(false);
    expect(testRobots(file, { path: "https://example.com/files/a.pdf", agent: "" }).allowed).toBe(false);
  });
  it("uses the group that names the crawler, ignoring the * group and letter case", () => {
    const result = testRobots(file, { path: "/admin", agent: "bingbot" });
    expect(result.allowed).toBe(true);
    expect(testRobots(file, { path: "/private/x", agent: "Googlebot" }).allowed).toBe(false);
    expect(testRobots(file, { path: "/admin", agent: "DuckDuckBot" }).groupNote).toBe("User-agent: * (no group names DuckDuckBot)");
  });
  it("treats an empty Disallow as no rule, matches encoded paths, and lists lines it cannot read", () => {
    expect(testRobots("User-agent: *\nDisallow:", { path: "/x", agent: "" }).allowed).toBe(true);
    expect(testRobots("User-agent: *\nDisallow: /caf%c3%a9", { path: "/café", agent: "" }).allowed).toBe(false);
    expect(parseRobots(file).notUnderstood).toEqual([{ line: 6, text: "Dissallow: /typo" }]);
    const report = robotsReport(file, { path: "/admin/settings", agent: "" });
    expect(report.startsWith("BLOCKED: /admin/settings for any crawler\nDeciding rule: Disallow: /admin (line 3)\nGroup used: User-agent: *")).toBe(true);
    expect(report).toContain("Sitemaps (1):\nhttps://example.com/sitemap.xml");
    expect(() => robotsReport(file, { path: "admin", agent: "" })).toThrow("slash");
  });
});

describe("HTML sitemap generator", () => {
  it("escapes addresses and headings and skips repeats", () => {
    const html = buildSitemap('https://example.com/?a=1&b="x"\n\nhttps://example.com/?a=1&b="x"\nhttps://example.com/<b>', { title: "Tom & Jo <Sitemap>", skipRepeats: true });
    expect(html).toContain("<title>Tom &amp; Jo &lt;Sitemap&gt;</title>");
    expect(html.match(/<li>/g)).toHaveLength(2);
    expect(html).toContain('<li><a href="https://example.com/?a=1&amp;b=%22x%22">https://example.com/?a=1&amp;b=&quot;x&quot;</a></li>');
    expect(html).not.toContain("<b>");
  });
  it("names the lines that are not web addresses", () => {
    expect(() => buildSitemap("https://a.com\nnot a link\njavascript:alert(1)", { title: "Sitemap", skipRepeats: true })).toThrow("Lines 2, 3 are not");
    expect(() => buildSitemap("https://a.com", { title: " ", skipRepeats: true })).toThrow("heading");
  });
});

describe("CSS analyzer", () => {
  const css = `@import url("a.css");
/* .fake { color: #000000; } */
#abc, .card:is(a, b) { color: #FFF; background: url(img;x{}.png) rgb(0, 0, 0); content: "} #123456 {"; }
@media (min-width: 600px) { .card { color: #fff !important; --Gap: 4px } }
@keyframes spin { from { opacity: 0 } to { opacity: 1 } }
@font-face { font-family: "X"; }`;
  it("counts rules, selectors and declarations without reading comments, strings or ids as code", () => {
    const a = analyzeCss(css);
    expect(a.rules).toBe(2);
    expect(a.selectors).toBe(3);
    expect(a.declarations).toBe(8);
    expect(a.important).toBe(1);
    expect(a.comments).toBe(1);
    expect(a.colours).toEqual(["#fff", "rgb(0, 0, 0)"]);
    expect([...a.customProperties]).toEqual(["--Gap"]);
    expect(a.properties.get("color")).toBe(2);
    expect(Object.fromEntries(a.atRules)).toEqual({ "@import": 1, "@media": 1, "@keyframes": 1, "@font-face": 1 });
    expect(a.mediaQueries).toEqual(["(min-width: 600px)"]);
  });
  it("counts a property named like a built-in and reports unbalanced braces", () => {
    expect(analyzeCss("a { constructor: 1; constructor: 2 }").properties.get("constructor")).toBe(2);
    expect(() => cssReport("a { color: red", { top: 15 })).toThrow("line 1 is never closed");
    expect(() => cssReport("a { color: red } }", { top: 15 })).toThrow("no matching {");
    expect(() => cssReport("a { color: red }", { top: 0 })).toThrow("1 to 100");
    expect(cssReport("a { color: red }", { top: 15 })).toContain("Most used properties (1 of 1):\ncolor: 1");
  });
});

describe("JS dependency analyzer", () => {
  const code = `import React from "react";
import debounce from 'lodash/debounce';
import { a } from "@scope/pkg/sub";
export * from "./utils";
// import fake from "commented";
const text = 'require("in-a-string")';
const fs = require("node:fs"), path = require("path");
const lazy = () => import("./lazy.js");
const dyn = require(name);
import(\`./pages/\${page}.js\`);`;
  it("lists real statements only", async () => {
    const found = await findImports(code);
    expect(found.imports.map((i) => i.path)).toEqual(["react", "lodash/debounce", "@scope/pkg/sub", "./utils", "node:fs", "path", "./lazy.js"]);
    expect(found.computed).toBe(2);
  });
  it("groups packages, built-ins and local files", async () => {
    expect(classifyImport("@scope/pkg/sub")).toEqual({ group: "package", name: "@scope/pkg" });
    expect(classifyImport("fs/promises")).toEqual({ group: "node", name: "fs/promises" });
    expect(classifyImport("../a")).toEqual({ group: "local", name: "../a" });
    const report = await dependencyReport(code);
    expect(report).toContain("Statements found: 9\nimport: 3 | export from: 1 | require(): 2 | import(): 1 | computed path: 2");
    expect(report).toContain("Packages (3):\n@scope/pkg: 1 time (@scope/pkg/sub)\nlodash: 1 time (lodash/debounce)\nreact: 1 time");
    expect(report).toContain("Node.js built-ins (2):\nnode:fs: 1 time\npath: 1 time");
    expect(report).toContain("Local files (2):\n./lazy.js: 1 time\n./utils: 1 time");
  });
  it("explains code it cannot read", async () => {
    await expect(dependencyReport("const x: number = 1;")).rejects.toThrow(/not valid JavaScript.*line 1.*TypeScript/);
    expect(await dependencyReport("const x = 1;")).toBe("No import, export from or require() statements were found.");
  });
});

describe("XML to CSV", () => {
  it("uses each child of the top element as a row, whatever its name", () => {
    const xml = `<?xml version="1.0"?><people><person id="1"><name>Alice &amp; Co</name><phone>1</phone><phone>2</phone><address><city>Oslo</city></address></person><person id="2"><name><![CDATA[Bob, <Jr>]]></name><note>=SUM(A1)</note></person></people>`;
    expect(xmlToCsv(xml, { rowTag: "" })).toBe(`[@id],name,phone,phone[2],address.city,note\n1,Alice & Co,1,2,Oslo,\n2,"Bob, <Jr>",,,,'=SUM(A1)`);
  });
  it("finds a typed row tag at any depth and reports a missing one", () => {
    const xml = "<feed><meta>x</meta><items><item>a</item><item>b</item></items></feed>";
    expect(xmlToCsv(xml, { rowTag: "item" })).toBe("item\na\nb");
    expect(() => xmlToCsv(xml, { rowTag: "Item" })).toThrow("No <Item> elements");
    expect(() => xmlToCsv("<a>text</a>", { rowTag: "" })).toThrow("no elements inside");
    expect(() => xmlToCsv("<a><b></a>", { rowTag: "" })).toThrow();
  });
});

describe("JSON to table", () => {
  const json = '[{"name":"Alice","id":12345678901234567890},{"name":"Bob","tags":["a","b"],"note":"x|y\\nz"},{"name":"日本"}]';
  it("gives every key a column and keeps long numbers", () => {
    expect(jsonToTable(json, { format: "text" })).toBe([
      "name  | id                   | tags      | note",
      "------+----------------------+-----------+-------",
      "Alice | 12345678901234567890 |           |",
      'Bob   |                      | ["a","b"] | x|y\\nz',
      "日本  |                      |           |",
    ].join("\n"));
  });
  it("escapes Markdown and HTML", () => {
    expect(jsonToTable('[{"a":"x|y","b":"<b>"}]', { format: "markdown" })).toBe("| a | b |\n| --- | --- |\n| x\\|y | &lt;b&gt; |");
    expect(jsonToTable('[{"a":"<b>&"}]', { format: "html" })).toContain("<tr><td>&lt;b&gt;&amp;</td></tr>");
  });
  it("accepts one object or plain values and explains bad input", () => {
    expect(jsonToTable('{"a":1.0}', { format: "text" })).toBe("a\n---\n1.0");
    expect(jsonToTable('[1,"two",{"x":true}]', { format: "text" })).toBe("value | x\n------+-----\n1     |\ntwo   |\n      | true");
    expect(() => jsonToTable("[]", { format: "text" })).toThrow("empty");
    expect(() => jsonToTable("{bad", { format: "text" })).toThrow("not valid JSON");
    expect(() => jsonToTable("5", { format: "text" })).toThrow("list");
  });
});
