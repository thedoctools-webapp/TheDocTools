// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("unicode-escape engine", () => {
  it("escapes accented, CJK, and astral characters while preserving printable ASCII", async () => {
    const result = await run("Café 日本語 🎉", {}, context());
    expect(result).toMatchObject({ ok: true, data: "Caf\\u00e9 \\u65e5\\u672c\\u8a9e \\u{1f389}" });
  });

  it("returns cancellation when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("日本語", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});