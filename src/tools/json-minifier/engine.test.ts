// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({
  signal,
  logger: silentLogger,
  onProgress: () => undefined,
});

describe("json-minifier engine", () => {
  it("removes formatting whitespace while preserving parsed JSON values", async () => {
    const result = await run('{\n  "name": "DocTools",\n  "active": true,\n  "items": [1, 2]\n}', {}, context());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe('{"name":"DocTools","active":true,"items":[1,2]}');
      expect(JSON.parse(result.data)).toEqual({ name: "DocTools", active: true, items: [1, 2] });
      expect(result.stats.bytesOut).toBeLessThan(result.stats.bytesIn);
    }
  });

  it("rejects malformed JSON with a clear input error", async () => {
    const result = await run('{"items":[}', {}, context());
    expect(result).toEqual({ ok: false, error: { code: "invalid_input", message: 'Invalid JSON. Line 1, column 11: Expected a value but found "}".' } });
  });

  it("returns a cancelled result when cancellation is already requested", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await run("{}", {}, context(controller.signal));
    expect(result).toEqual({ ok: false, error: { code: "cancelled", message: "Minification was cancelled." } });
  });
});