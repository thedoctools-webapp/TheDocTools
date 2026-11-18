// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("json-to-yaml engine", () => {
  it("quotes strings and preserves nested objects and arrays", async () => {
    const result = await run('{"label":"true","items":[1,{"two words":"a: b"}]}', {}, context());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe('"label": "true"\n"items":\n  - 1\n  -\n    "two words": "a: b"\n');
    }
  });

  it("rejects malformed JSON", async () => {
    expect(await run("{bad}", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("returns cancellation when requested", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("{}", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});