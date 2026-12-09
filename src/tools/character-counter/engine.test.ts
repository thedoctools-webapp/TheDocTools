// @vitest-environment node
import { describe, expect, it } from "vitest";
import { countCharacters, run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("character-counter engine", () => {
  it("counts the established character, word, sentence, line, paragraph, and reading values", () => {
    expect(countCharacters("Hello world.\n\nSecond paragraph!")).toEqual({
      characters: 31,
      charactersNoSpaces: 27,
      words: 4,
      sentences: 2,
      lines: 3,
      paragraphs: 2,
      readingTime: "1 sec",
    });
  });

  it("returns zero content statistics for empty input", () => {
    expect(countCharacters("")).toEqual({ characters: 0, charactersNoSpaces: 0, words: 0, sentences: 0, lines: 0, paragraphs: 0, readingTime: "0 sec" });
  });

  it("reports cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("hello", {}, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});