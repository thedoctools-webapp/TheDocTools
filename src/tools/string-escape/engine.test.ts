// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("string-escape engine", () => {
  it("escapes quotes, slashes, line breaks, tabs, and control characters", async () => {
    const result = await run('line 1\n"quoted" \\path\t\u0001', {}, context());
    expect(result).toMatchObject({ ok: true, data: 'line 1\\n\\"quoted\\" \\\\path\\t\\x01' });
  });

  it("preserves Unicode text while escaping syntax characters", async () => {
    const result = await run("こんにちは 🌍", {}, context());
    expect(result).toMatchObject({ ok: true, data: "こんにちは 🌍" });
  });

  it("returns cancellation when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("text", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});