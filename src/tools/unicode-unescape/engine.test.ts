// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("unicode-unescape engine", () => {
  it("decodes Unicode and hex escapes including astral code points", async () => {
    const result = await run("Caf\\u00e9 \\u65e5\\u672c\\u8a9e \\u{1f389} \\x21\\n\\t\\r", {}, context());
    expect(result).toMatchObject({ ok: true, data: "Café 日本語 🎉 !\n\t\r" });
  });

  it("rejects incomplete and out-of-range escapes", async () => {
    expect(await run("\\u12", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("\\u{110000}", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });

  it("returns cancellation when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("\\u65e5", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});