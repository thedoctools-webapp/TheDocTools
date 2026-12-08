// @vitest-environment node
import { describe, expect, it } from "vitest";
import { minifyXml, run } from "./engine";
import { silentLogger } from "../types";

const context = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("xml-minifier engine", () => {
  it("removes whitespace between tags and keeps text content exactly", () => {
    expect(minifyXml("<root>\n  <item>Two  words\nhere</item>\n  <empty/>\n</root>\n", { removeComments: false })).toBe("<root><item>Two  words\nhere</item><empty/></root>");
  });

  it("keeps CDATA, comments and quoted attribute values untouched", () => {
    const xml = '<a title="x > y">\n  <!-- keep\n me -->\n  <![CDATA[ <b>\n raw </b> ]]>\n</a>';
    expect(minifyXml(xml, { removeComments: false })).toBe('<a title="x > y"><!-- keep\n me --><![CDATA[ <b>\n raw </b> ]]></a>');
  });

  it("removes comments only when asked", () => {
    expect(minifyXml("<a>\n <!-- gone --> <b/>\n</a>", { removeComments: true })).toBe("<a><b/></a>");
  });

  it("asks for corrected input when there are no tags", async () => {
    expect(await run("just text", { removeComments: false }, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});
