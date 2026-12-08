// @vitest-environment node
import { describe, expect, it } from "vitest";
import { JsonNumber, jsonForSpreadsheet, parseJsonLossless, stringifyJsonLossless } from "./jsonText";
import { runJsonConverter } from "./jsonConverters";
import { flattenJson, jsonToQueryString, parseJsonObject } from "./jsonShape";
import { buildQueryString } from "./queryString";

const ctx = { signal: new AbortController().signal, onProgress: () => {}, logger: { info: () => {}, warn: () => {}, error: () => {} } } as never;
const BIG = "12345678901234567890";
const convert = async (input: string, format: "csv" | "xml" | "yaml") => {
  const result = await runJsonConverter(input, ctx, format);
  if (result.ok === false) throw new Error(result.error.message);
  return result.data;
};

describe("lossless JSON numbers", () => {
  it("keeps ordinary values as plain JavaScript values", () => {
    expect(parseJsonLossless(' {"a":[1,-2.5,true,null,"x\\n\\u00e9"],"b":{},"c":[],"d":1e3} ')).toEqual({ a: [1, -2.5, true, null, "x\né"], b: {}, c: [], d: 1000 });
  });
  it("keeps the written digits of numbers the browser would round", () => {
    const value = parseJsonLossless(`{"id":${BIG},"price":1.0,"tiny":0.12345678901234567890123}`) as Record<string, JsonNumber>;
    expect(value.id).toEqual(new JsonNumber(BIG, false));
    expect(value.price).toEqual(new JsonNumber("1.0", true));
    expect(value.tiny.exact).toBe(false);
  });
  it("rejects invalid JSON and handles odd keys", () => {
    expect(() => parseJsonLossless("{a:1}")).toThrow();
    expect(() => parseJsonLossless("[1,]")).toThrow();
    const value = parseJsonLossless('{"__proto__":1,"a\\"}":2}') as Record<string, unknown>;
    expect(Object.keys(value)).toEqual(["__proto__", 'a"}']);
  });
  it("writes values back with the same digits", () => {
    const text = `{"id":${BIG},"list":[1.0,"a"],"empty":{}}`;
    expect(stringifyJsonLossless(parseJsonLossless(text))).toBe(text);
    expect(stringifyJsonLossless(parseJsonLossless(text), 2)).toBe(`{\n  "id": ${BIG},\n  "list": [\n    1.0,\n    "a"\n  ],\n  "empty": {}\n}`);
  });
  it("converts to CSV, XML and YAML without rounding", async () => {
    const input = `[{"id":${BIG},"nested":{"n":${BIG}}}]`;
    expect(await convert(input, "csv")).toContain(`${BIG},"{""n"":${BIG}}"`);
    expect(await convert(input, "xml")).toContain(`<id>${BIG}</id>`);
    expect(await convert(input, "yaml")).toContain(`"id": ${BIG}`);
    await expect(convert(`[${BIG}]`, "csv")).rejects.toThrow(/object/);
  });
  it("flattens and builds query strings without rounding", () => {
    expect(stringifyJsonLossless(flattenJson(parseJsonObject(`{"a":{"id":${BIG}}}`)))).toBe(`{"a.id":${BIG}}`);
    expect(jsonToQueryString(parseJsonObject(`{"a":{"id":${BIG}}}`))).toBe(`?a%5Bid%5D=${BIG}`);
    expect(buildQueryString(`{"id":${BIG},"ids":[${BIG}]}`)).toBe(`?id=${BIG}&ids=${BIG}`);
  });
  it("gives spreadsheets a number when exact and text when not", () => {
    expect(jsonForSpreadsheet(parseJsonLossless(`[{"a":1.0,"b":${BIG}}]`))).toEqual([{ a: 1, b: BIG }]);
  });
});
