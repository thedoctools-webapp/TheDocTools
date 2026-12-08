// @vitest-environment node
import { describe, expect, it } from "vitest";
import { silentLogger } from "../types";
import { formatXml } from "../xml-formatter/engine";
import { xmlToJson, run as runXmlToJson } from "../xml-to-json/engine";
import { parseEnv, run as runEnv } from "../env-to-json/engine";
import { minifyCss } from "../css-minifier/engine";
import { minifySql } from "../sql-minifier/engine";

const context = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("xml formatter", () => {
  it("indents nested elements", () => {
    expect(formatXml('<?xml version="1.0"?><root><item><name>Test</name></item><empty/></root>', { indent: "2" }))
      .toBe('<?xml version="1.0"?>\n<root>\n  <item>\n    <name>Test</name>\n  </item>\n  <empty/>\n</root>');
  });
  it("copies text, mixed content and CDATA exactly", () => {
    const mixed = "<p>Hello  <b>big</b>\n world</p>";
    const cdata = "<s><![CDATA[ <a>\n  raw </a> ]]></s>";
    expect(formatXml(`<doc>${mixed}${cdata}</doc>`, { indent: "tab" })).toBe(`<doc>\n\t${mixed}\n\t${cdata}\n</doc>`);
  });
  it("keeps comments and tags inside comments untouched", () => {
    expect(formatXml("<a><!-- <b> not a tag\n second line --><c/></a>", { indent: "4" })).toBe("<a>\n    <!-- <b> not a tag\n second line -->\n    <c/>\n</a>");
  });
  it("keeps > inside attribute values and respects xml:space", () => {
    expect(formatXml('<a t="x > y"><b xml:space="preserve"> <c/> </b></a>', { indent: "2" })).toBe('<a t="x > y">\n  <b xml:space="preserve"> <c/> </b>\n</a>');
  });
  it("rejects wrongly nested or unclosed tags", () => {
    expect(() => formatXml("<a><b></a></b>", { indent: "2" })).toThrow(/closed by/);
    expect(() => formatXml("<a><b></b>", { indent: "2" })).toThrow(/never closed/);
    expect(() => formatXml("<a>text < more</a>", { indent: "2" })).toThrow(/unfinished tag/);
  });
});

describe("xml to json", () => {
  const json = (xml: string) => JSON.parse(xmlToJson(xml));
  it("converts elements, attributes and repeated tags", () => {
    expect(json('<root id="1"><name>John</name><tag>a</tag><tag>b</tag><empty/></root>'))
      .toEqual({ root: { "@attributes": { id: "1" }, name: "John", tag: ["a", "b"], empty: "" } });
  });
  it("keeps every piece of mixed text", () => {
    expect(json("<p>Hello <b>big</b> world</p>")).toEqual({ p: { b: "big", "#text": ["Hello", "world"] } });
  });
  it("keeps CDATA exactly and ignores comments", () => {
    expect(json("<a><!-- note --><![CDATA[ <b> & raw ]]></a>")).toEqual({ a: " <b> & raw " });
    expect(json("<a>x<!-- c -->y</a>")).toEqual({ a: "xy" });
    expect(json("<a>\n  pre <![CDATA[ mid ]]> post\n</a>")).toEqual({ a: "pre  mid  post" });
    expect(json("<a>\n  <![CDATA[ only ]]>\n</a>")).toEqual({ a: " only " });
  });
  it("decodes entities in text and attributes", () => {
    expect(json('<a t="1 &lt; 2 &amp; &quot;q&quot;">Tom &amp; Jerry &#233;&#x1F600; &unknown;</a>'))
      .toEqual({ a: { "@attributes": { t: '1 < 2 & "q"' }, "#text": "Tom & Jerry é😀 &unknown;" } });
  });
  it("stores a tag named __proto__ as data", () => {
    expect(xmlToJson("<a><__proto__>x</__proto__></a>")).toContain('"__proto__": "x"');
  });
  it("asks for corrected input on several roots or broken nesting", async () => {
    expect(await runXmlToJson("<a/><b/>", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await runXmlToJson("<a><b></a>", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});

describe(".env to json", () => {
  it("drops full-line and trailing comments but keeps # inside values", () => {
    expect({ ...parseEnv("# header\nAPI_KEY=abc123 # prod key\nPASS=pa#ss\nURL=https://x.test/a#frag\nEMPTY=\n\nexport NAME = Ana Maria  ") })
      .toEqual({ API_KEY: "abc123", PASS: "pa#ss", URL: "https://x.test/a#frag", EMPTY: "", NAME: "Ana Maria" });
  });
  it("keeps quoted values exactly, including # and line breaks", () => {
    expect({ ...parseEnv('A="x # not a comment" # real\nB=\' spaced \'\nC="line1\\nline2 \\"q\\""\nD="first\nsecond"\nE=\'raw\\n\'') })
      .toEqual({ A: "x # not a comment", B: " spaced ", C: 'line1\nline2 "q"', D: "first\nsecond", E: "raw\\n" });
  });
  it("uses the last value when a key repeats and stores __proto__ as data", () => {
    const parsed = parseEnv("A=1\nA=2\n__proto__=x");
    expect(parsed.A).toBe("2");
    expect(Object.keys(parsed)).toEqual(["A", "__proto__"]);
  });
  it("reports the line of a broken entry without echoing its value", async () => {
    const bad = await runEnv("A=1\njust some words", {}, context());
    expect(bad).toMatchObject({ ok: false, error: { code: "invalid_input", message: "Line 2 is not a KEY=value pair." } });
    const open = await runEnv('SECRET="hunter2', {}, context());
    expect(open).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(JSON.stringify(open)).not.toContain("hunter2");
  });
});

describe("css minifier", () => {
  it("removes comments and spare whitespace", () => {
    expect(minifyCss("/* note */\na , b {\n  color : red ;\n  margin: 0 auto;\n}\n")).toBe("a,b{color :red;margin:0 auto}");
  });
  it("copies strings and url() values exactly", () => {
    expect(minifyCss('a::before { content: "a  /* x */ ; b" ; background: url( http://x.test/a;b.png ) }'))
      .toBe('a::before{content:"a  /* x */ ; b";background:url(http://x.test/a;b.png)}');
    expect(minifyCss("a{background:url( 'a  b.png' )}")).toBe("a{background:url('a  b.png' )}");
  });
  it("keeps spaces that change meaning", () => {
    expect(minifyCss("ul :first-child > li + li { width: calc(100% - 2px) }")).toBe("ul :first-child > li + li{width:calc(100% - 2px)}");
    expect(minifyCss("a{margin:0/* x */auto}")).toBe("a{margin:0/**/auto}");
  });
  it("keeps /*! comments", () => {
    expect(minifyCss("/*! license */\na { }")).toBe("/*! license */ a{}");
  });
  it("rejects unclosed comments and strings", () => {
    expect(() => minifyCss("a{} /* open")).toThrow(/never closed/);
    expect(() => minifyCss('a{content:"open}')).toThrow(/never closed/);
  });
});

describe("sql minifier", () => {
  const std = (sql: string) => minifySql(sql, { dialect: "standard" });
  const my = (sql: string) => minifySql(sql, { dialect: "mysql" });
  it("removes comments and spare whitespace", () => {
    expect(std("SELECT a ,  b -- pick\nFROM t /* all\n rows */ WHERE ( a = 1 ) ;\n")).toBe("SELECT a,b FROM t WHERE (a = 1);");
  });
  it("copies quoted text and names exactly", () => {
    expect(std("SELECT 'a  -- b  /* c */', 'it''s  x', \"my  col\" FROM t")).toBe("SELECT 'a  -- b  /* c */','it''s  x',\"my  col\" FROM t");
    expect(std("SELECT 'a\\' , 'b  c'")).toBe("SELECT 'a\\','b  c'");
    expect(std("SELECT E'it\\'s  x' ,  1")).toBe("SELECT E'it\\'s  x',1");
  });
  it("keeps dollar-quoted bodies and executable comments", () => {
    const body = "$fn$\n  BEGIN  -- inner\n    RETURN 'x';\n  END\n$fn$";
    expect(std(`CREATE FUNCTION f()  RETURNS text AS ${body}  LANGUAGE plpgsql;`)).toBe(`CREATE FUNCTION f() RETURNS text AS ${body} LANGUAGE plpgsql;`);
    expect(std("SELECT /*+ INDEX(t  i) */  a FROM t WHERE x = $1")).toBe("SELECT /*+ INDEX(t  i) */ a FROM t WHERE x = $1");
  });
  it("handles nested comments in standard style", () => {
    expect(std("SELECT /* a /* b */ c */ 1")).toBe("SELECT 1");
  });
  it("follows MySQL rules when chosen", () => {
    expect(my("SELECT 'it\\'s  x' ,  5--3 # tail\n-- gone\nFROM `my  t`")).toBe("SELECT 'it\\'s  x',5--3 FROM `my  t`");
    expect(my("SELECT /*!40101 SQL_NO_CACHE */  1")).toBe("SELECT /*!40101 SQL_NO_CACHE */ 1");
  });
  it("keeps spaces around operators and before brackets", () => {
    expect(std("SELECT a  <@  b , count (*) FROM t WHERE x = @y")).toBe("SELECT a <@ b,count (*) FROM t WHERE x = @y");
  });
  it("rejects unclosed quotes and comments", () => {
    expect(() => std("SELECT 'open")).toThrow(/never closed/);
    expect(() => std("SELECT 1 /* open")).toThrow(/never closed/);
  });
});

describe("lossless json re-spacing", () => {
  it("copies numbers, strings and repeated keys exactly", async () => {
    const { reprintJson } = await import("./jsonText");
    const source = '{ "id": 12345678901234567890, "price": 1.0, "e": 1E3, "s": "a  \\" , : { } [ ]\\u00e9", "s": [ ], "o": { }, "l": [true, null] }';
    expect(reprintJson(source, 0)).toBe('{"id":12345678901234567890,"price":1.0,"e":1E3,"s":"a  \\" , : { } [ ]\\u00e9","s":[],"o":{},"l":[true,null]}');
    expect(reprintJson('{"a":[1,{"b":"x y"}],"n":9007199254740993}', 2)).toBe('{\n  "a": [\n    1,\n    {\n      "b": "x y"\n    }\n  ],\n  "n": 9007199254740993\n}');
  });
  it("matches the usual layout for ordinary JSON", async () => {
    const { reprintJson } = await import("./jsonText");
    const value = { a: [1, 2, { b: "x", c: [] }], d: {}, e: "t", f: null };
    expect(reprintJson(JSON.stringify(value), 2)).toBe(JSON.stringify(value, null, 2));
    expect(reprintJson(JSON.stringify(value, null, 4), 0)).toBe(JSON.stringify(value));
  });
});
