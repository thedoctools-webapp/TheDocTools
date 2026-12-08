// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("json-flatten engine", () => {
  it("flattens nested objects and keeps arrays and empty objects as values", async () => {
    const result = await run('{"user":{"name":{"first":"Ana"},"tags":["a","b"],"meta":{}},"n":1}', {}, context());
    expect(result).toMatchObject({ ok: true });
    if (result.ok === true) expect(JSON.parse(result.data)).toEqual({ "user.name.first": "Ana", "user.tags": ["a", "b"], "user.meta": {}, n: 1 });
  });

  it("asks for corrected input on invalid JSON or a non-object top level", async () => {
    expect(await run("{oops", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("[1,2]", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("keeps a __proto__ key as plain data", async () => {
    const result = await run('{"__proto__":{"polluted":true}}', {}, context());
    expect(result).toMatchObject({ ok: true, data: '{\n  "__proto__.polluted": true\n}' });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
