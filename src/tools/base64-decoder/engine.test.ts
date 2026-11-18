// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("base64-decoder engine", () => {
  it("decodes UTF-8 text and ignores line breaks", async () => {
    expect(await run("SGVsbG8sIOS4lueV\njCDwn4yN", {}, context())).toMatchObject({ ok: true, data: "Hello, 世界 🌍" });
  });

  it("accepts URL-safe input with missing padding", async () => {
    expect(await run("w7_Dvw", {}, context())).toMatchObject({ ok: true, data: "ÿÿ" });
    expect(await run("YWI", {}, context())).toMatchObject({ ok: true, data: "ab" });
  });

  it("rejects invalid characters, impossible lengths and binary data", async () => {
    expect(await run("abc$", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("abcde", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("/w==", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});
