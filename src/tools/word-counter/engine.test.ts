// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("word-counter engine", () => {
  it("returns the existing counts and estimates as a downloadable report", async () => {
    const result = await run("Hello world.\n\nSecond paragraph!", {}, context());
    expect(result).toMatchObject({ ok: true, data: "Words: 4\nCharacters: 31\nCharacters (no spaces): 27\nSentences: 2\nParagraphs: 2\nReading time: 1 sec\nSpeaking time: 2 sec", stats: { itemsOut: 7 } });
  });

  it("reports cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("hello", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});