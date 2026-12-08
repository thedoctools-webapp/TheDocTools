// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("yaml-validator engine", () => {
  it("reports valid YAML with its parsed form", async () => {
    expect(await run("name: Ana\nitems:\n  - 1\n", {}, context())).toMatchObject({
      ok: true,
      data: '✅ Valid YAML\n\nParsed as JSON:\n{\n  "name": "Ana",\n  "items": [\n    1\n  ]\n}',
    });
  });

  it("reports invalid YAML as a result with the error position", async () => {
    const result = await run("a: 1\n  b: 2\n", {}, context());
    expect(result).toMatchObject({ ok: true });
    if (result.ok === true) {
      expect(result.data.startsWith("❌ Invalid YAML")).toBe(true);
      expect(result.data).toMatch(/\(2:\d+\)|line 2/);
    }
  });
});
