// @vitest-environment node
import { describe, expect, it } from "vitest";
import { silentLogger } from "../types";
import { beautifyCss } from "../css-beautifier/engine";
import { minifyHtml } from "../html-minifier/engine";
import { beautifyHtml } from "../html-beautifier/engine";
import { formatSql } from "../sql-formatter/engine";
import { formatGraphql } from "../graphql-formatter/engine";
import { formatEnv, run as runEnvFormat } from "../env-file-formatter/engine";
import { curlToFetch, splitShellWords } from "../curl-to-fetch/engine";

const context = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("css beautifier", () => {
  it("puts rules and declarations on their own lines", () => {
    expect(beautifyCss("a,b{color:red;margin:0 auto}@media (min-width:1px){p{top:0}}", { indent: "2" }))
      .toBe("a,b {\n  color:red;\n  margin:0 auto\n}\n\n@media (min-width:1px) {\n  p {\n    top:0\n  }\n}");
  });
  it("never breaks inside strings, url() values or brackets", () => {
    const css = 'a::after{content:"; } {";background:url(data:image/png;base64,AA==);x:y(a;b)}';
    expect(beautifyCss(css, { indent: "tab" })).toBe('a::after {\n\tcontent:"; } {";\n\tbackground:url(data:image/png;base64,AA==);\n\tx:y(a;b)\n}');
  });
  it("keeps comments and selector spacing", () => {
    expect(beautifyCss("/* head; */ul :hover>li{/* in } */color:red}", { indent: "2" })).toBe("/* head; */\nul :hover>li {\n  /* in } */\n  color:red\n}");
  });
});

describe("html minifier", () => {
  it("collapses whitespace but keeps the space between inline elements", () => {
    expect(minifyHtml("<div>\n  <p>\n    Hello   <b>big</b>  <i>world</i>\n  </p>\n</div>\n", { removeComments: true })).toBe("<div><p>Hello <b>big</b> <i>world</i></p></div>");
  });
  it("copies pre, textarea, script and style exactly", () => {
    const raw = '<pre>  a\n   b </pre><textarea> x\n\n y </textarea><script>var a = "<b>  x";  // keep\n</script><style>a  {  }</style>';
    expect(minifyHtml(`<body>\n ${raw} \n</body>`, { removeComments: true })).toBe(`<body>${raw.replace("</pre><textarea>", "</pre><textarea>")}</body>`);
  });
  it("keeps attribute values and handles comments as chosen", () => {
    const html = '<a title="a   >   b"  href=x>t</a> <!-- note --> <!--[if IE]><p>x</p><![endif]-->';
    expect(minifyHtml(html, { removeComments: true })).toBe('<a title="a   >   b"  href=x>t</a> <!--[if IE]><p>x</p><![endif]-->');
    expect(minifyHtml(html, { removeComments: false })).toContain("<!-- note -->");
  });
});

describe("html beautifier", () => {
  it("indents block elements and keeps inline content on its line", () => {
    expect(beautifyHtml("<!doctype html><html><body><div><p>Hello <b>big</b> <i>world</i></p><ul><li>a</li><li>b<br>c</li></ul></div></body></html>", { indent: "2" }))
      .toBe("<!doctype html>\n<html>\n  <body>\n    <div>\n      <p>Hello <b>big</b> <i>world</i></p>\n      <ul>\n        <li>a</li>\n        <li>\n          b\n          <br>\n          c\n        </li>\n      </ul>\n    </div>\n  </body>\n</html>");
  });
  it("does not add space between adjacent inline elements", () => {
    expect(beautifyHtml("<p><b>a</b><i>b</i><!--c-->d</p>", { indent: "2" })).toBe("<p><b>a</b><i>b</i><!--c-->d</p>");
  });
  it("copies pre and script exactly", () => {
    const pre = "<pre>  a\n   b </pre>";
    const script = '<script>if (a < b) { x("</div>") }\n</script>';
    expect(beautifyHtml(`<div>${pre}${script}</div>`, { indent: "2" })).toBe(`<div>\n  ${pre}\n  ${script}\n</div>`);
  });
});

describe("sql formatter", () => {
  it("lays out clauses and upper-cases keywords", () => {
    expect(formatSql("select a, b from t where a = 1 and b between 1 and 2 order by a", { dialect: "standard", uppercase: true }))
      .toBe("SELECT a,\n  b\nFROM t\nWHERE a = 1\n  AND b BETWEEN 1 AND 2\nORDER BY a");
  });
  it("never changes quoted text, quoted names or comments", () => {
    const out = formatSql("select 'select  a, b from  t  and x' as \"order  by\", `from` from t -- where and, or\nwhere x = 'or'", { dialect: "mysql", uppercase: true });
    expect(out).toContain("'select  a, b from  t  and x'");
    expect(out).toContain('"order  by"');
    expect(out).toContain("`from`");
    expect(out).toContain("-- where and, or\n");
    expect(out).toContain("WHERE x = 'or'");
  });
  it("keeps operators as typed and can leave keyword case alone", () => {
    expect(formatSql("select a::text,b>=1 from t", { dialect: "standard", uppercase: false })).toBe("select a::text,\n  b>=1\nfrom t");
  });
});

describe("graphql formatter", () => {
  it("indents selections and keeps arguments on one line", () => {
    expect(formatGraphql('query Q($id: ID!) { user(id: $id, name: "a  b {x}") { id name ... on Admin { level } } }'))
      .toBe('query Q($id: ID!) {\n  user(id: $id, name: "a  b {x}") {\n    id\n    name\n    ... on Admin {\n      level\n    }\n  }\n}');
  });
  it("keeps comments and text blocks exactly", () => {
    const block = '"""\n  Two  spaces # not a comment\n"""';
    expect(formatGraphql(`${block} type A { # note { }\n id: ID! }`)).toBe(`${block}\ntype A {\n  # note { }\n  id: ID!\n}`);
  });
  it("rejects an unclosed string", () => {
    expect(() => formatGraphql('{ a(b: "open) }')).toThrow(/never closed/);
  });
});

describe(".env formatter", () => {
  it("tidies spacing and keeps values, quotes and comments exactly", () => {
    expect(formatEnv("  db_url = postgres://u:p@h/db   # main\n\n\n# note\nexport  Name='a  # b'\nQ=\"x \\q\"", { uppercaseKeys: false }))
      .toBe("db_url=postgres://u:p@h/db # main\n\n# note\nexport Name='a  # b'\nQ=\"x \\q\"");
  });
  it("upper-cases keys only when asked", () => {
    expect(formatEnv("db_url=Abc", { uppercaseKeys: true })).toBe("DB_URL=Abc");
  });
  it("reports a broken line instead of rewriting it", async () => {
    expect(await runEnvFormat("A=1\nnot a pair", { uppercaseKeys: false }, context())).toMatchObject({ ok: false, error: { code: "invalid_input", message: "Line 2 is not a KEY=value pair." } });
  });
});

describe("curl to fetch", () => {
  it("splits words like a shell", () => {
    expect(splitShellWords(`curl 'a  b' "c \\" d" e\\ f \\\n $'g\\n\\'h'`)).toEqual(["curl", "a  b", 'c " d', "e f", "g\n'h"]);
  });
  it("keeps the request body and headers exactly", () => {
    const out = curlToFetch(`curl -X POST 'https://x.test/api?a=1&b=2' \\\n  -H 'Content-Type: application/json' \\\n  -H "X-Note: two  spaces" \\\n  --data-raw '{"text": "line one\\n  two   spaces"}'`);
    expect(out).toContain('fetch("https://x.test/api?a=1&b=2", {');
    expect(out).toContain('"X-Note": "two  spaces"');
    expect(out).toContain(`body: ${JSON.stringify('{"text": "line one\\n  two   spaces"}')}`);
    expect(out).toContain('method: "POST"');
  });
  it("defaults to POST with form encoding and joins repeated data", () => {
    const out = curlToFetch("curl https://x.test -d a=1 -d b=2 -u ana:pw -sSL -o out.txt");
    expect(out).toContain('method: "POST"');
    expect(out).toContain('body: "a=1&b=2"');
    expect(out).toContain('"Content-Type": "application/x-www-form-urlencoded"');
    expect(out).toContain('"Authorization": "Basic " + btoa("ana:pw")');
    expect(out).toContain('fetch("https://x.test"');
  });
  it("rejects what it cannot convert", () => {
    expect(() => curlToFetch("wget https://x.test")).toThrow(/start with curl/);
    expect(() => curlToFetch("curl https://x.test -d @body.json")).toThrow(/from a file/);
    expect(() => curlToFetch("curl 'https://x.test")).toThrow(/never closed/);
  });
});
