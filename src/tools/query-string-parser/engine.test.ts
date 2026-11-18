// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });
const parse = async (input: string) => { const r = await run(input, {}, ctx()); if ("error" in r) throw new Error(r.error.message); return JSON.parse(r.data); };

describe("query-string-parser engine", () => {
  it("parses a full URL, decodes values and groups repeated keys", async () => {
    expect(await parse("https://example.com/p?q=hello+world&tags=a&tags=b&city=M%C3%BCnchen#top")).toEqual({ q: "hello world", tags: ["a", "b"], city: "München" });
  });

  it("parses a bare query string with or without the leading ?", async () => {
    expect(await parse("?a=1&b=")).toEqual({ a: "1", b: "" });
    expect(await parse("a=1")).toEqual({ a: "1" });
  });

  it("keeps a __proto__ key as ordinary data", async () => {
    expect(await parse("__proto__=x")).toEqual(Object.fromEntries([["__proto__", "x"]]));
  });

  it("reports a URL without a query and invalid percent encoding", async () => {
    expect(await run("https://example.com/path", {}, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("?a=%E0%A4%A", {}, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});
