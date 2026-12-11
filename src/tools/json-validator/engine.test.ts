// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({
  signal,
  logger: silentLogger,
  onProgress: () => undefined,
});

describe("json-validator engine", () => {
  it("reports valid JSON and returns a readable formatted value", async () => {
    const result = await run('{"name":"DocTools","count":2}', {}, context());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe('✅ Valid JSON\n\n{\n  "name": "DocTools",\n  "count": 2\n}');
      expect(result.stats.note).toBe("Valid JSON");
    }
  });

  it("reports malformed JSON as a validation result instead of hiding the syntax error", async () => {
    const result = await run('{"count":}', {}, context());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toContain("❌ Invalid JSON");
      expect(result.data).toContain('Line 1, column 10: Expected a value but found "}".');
      expect(result.stats.note).toBe("Invalid JSON");
    }
  });

  it("returns a cancelled result when cancellation is already requested", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await run("{}", {}, context(controller.signal));
    expect(result).toEqual({ ok: false, error: { code: "cancelled", message: "Validation was cancelled." } });
  });
});