// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("json-to-base64 engine", () => {
  it("produces standard Base64 for JSON text", async () => {
    const result = await run('{"ok":true}', {}, context());
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data).toBe("eyJvayI6dHJ1ZX0=");
  });

  it("encodes Unicode as UTF-8 and preserves the original JSON text", async () => {
    const input = '{ "greeting": "こんにちは 🌍" }';
    const result = await run(input, {}, context());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(Buffer.from(result.data, "base64").toString("utf8")).toBe(input);
      expect(result.stats.bytesIn).toBe(new TextEncoder().encode(input).byteLength);
    }
  });

  it("rejects malformed JSON and returns cancellation when requested", async () => {
    expect(await run("{bad}", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    const controller = new AbortController();
    controller.abort();
    expect(await run("{}", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});