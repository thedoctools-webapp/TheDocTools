// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("json-to-xml engine", () => {
  it("escapes XML text, sanitizes element names, and wraps array roots", async () => {
    const result = await run('[{"bad key":"A & B < C"},{}]', {}, context());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toBe('<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <item>\n    <bad_key>A &amp; B &lt; C</bad_key>\n  </item>\n  <item/>\n</root>');
    }
  });

  it("rejects malformed JSON", async () => {
    expect(await run("{bad}", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("replaces characters XML 1.0 cannot represent", async () => {
    const result = await run('{"text":"before\\u0000after"}', {}, context());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toContain("before�after");
  });

  it("returns cancellation when requested", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("{}", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});