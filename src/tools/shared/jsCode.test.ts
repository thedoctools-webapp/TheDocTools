// @vitest-environment node
import { describe, expect, it } from "vitest";
import { silentLogger } from "../types";
import { minifyJs, run as runMinify } from "../js-minifier/engine";
import { beautifyJs } from "../js-beautifier/engine";
import { deobfuscateJs } from "../js-deobfuscator/engine";
import { obfuscateJs } from "../js-obfuscator/engine";

const context = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });
const evaluate = (code: string) => new Function(`${code}; return main();`)();

const SOURCE = `
// say hello
function main() {
  const url = "http://x.test//path  with  spaces"; /* inline */
  const pattern = /a\\/\\/b  c/g
  const tpl = \`line one
  // not a comment  \${url.length}\`
  let total = 1
  total++
  return [url, pattern.source, tpl, total, 'it\\'s', "é😀"].join("|")
}`;
const EXPECTED = evaluate(SOURCE);

describe("javascript tools", () => {
  it("minify keeps strings, regular expressions, template text and statement breaks", async () => {
    const code = await minifyJs(SOURCE, { shorten: false });
    expect(code).not.toContain("say hello");
    expect(code).not.toContain("inline");
    expect(code).toContain('"http://x.test//path  with  spaces"');
    expect(code).toContain("function main()");
    expect(code.length).toBeLessThan(SOURCE.length);
    expect(evaluate(code)).toBe(EXPECTED);
  });
  it("minify with shortened names still behaves the same", async () => {
    expect(evaluate(await minifyJs(SOURCE, { shorten: true }))).toBe(EXPECTED);
  });
  it("beautify keeps comments and behaviour", async () => {
    const code = await beautifyJs("function main(){/* note */const a={b:[1,2]};for(let i=0;i<2;i++){a.b.push(';,{')}return a.b.join('')}", { indent: "4" });
    expect(code).toContain("/* note */");
    expect(code).toContain("for (let i = 0; i < 2; i++) {");
    expect(code).toContain("\n    /* note */ const a = {");
    expect(evaluate(code)).toBe("12;,{;,{");
  });
  it("deobfuscate decodes escaped strings without touching their content", async () => {
    const code = await deobfuscateJs('function main(){var a="\\x48\\x69; {there}";return window["con"+"sole"]?a:a}');
    expect(code).toContain('"Hi; {there}"');
    expect(code).toContain("window.console");
  });
  it("obfuscate hides strings but keeps behaviour, directives and import paths", async () => {
    const code = await obfuscateJs(SOURCE);
    expect(code).not.toContain("x.test");
    expect(evaluate(code)).toBe(EXPECTED);
    const strict = await obfuscateJs('"use strict";import x from "./mod.js";export const a = "secret";');
    expect(strict).toContain('"use strict"');
    expect(strict).toContain('"./mod.js"');
    expect(strict).not.toContain("secret");
  });
  it("asks for corrected input when the code does not parse", async () => {
    const result = await runMinify("let = = 1", { shorten: false }, context());
    expect(result).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});
