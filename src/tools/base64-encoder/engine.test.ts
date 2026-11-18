// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("base64-encoder engine", () => {
  it("encodes UTF-8 text with standard padding", async () => {
    expect(await run("Hello, 世界 🌍", { variant: "standard" }, context())).toMatchObject({ ok: true, data: "SGVsbG8sIOS4lueVjCDwn4yN" });
    expect(await run("ab", { variant: "standard" }, context())).toMatchObject({ ok: true, data: "YWI=" });
  });

  it("uses - and _ without padding for URL-safe output", async () => {
    expect(await run("??>", { variant: "url-safe" }, context())).toMatchObject({ ok: true, data: "Pz8-" });
    expect(await run("ÿÿ", { variant: "url-safe" }, context())).toMatchObject({ ok: true, data: "w7_Dvw" });
  });

  it("returns cancellation when the signal is already aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("hello", { variant: "standard" }, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});
