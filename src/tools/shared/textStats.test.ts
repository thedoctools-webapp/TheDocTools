// @vitest-environment node
import { describe, expect, it } from "vitest";
import { countSentences, countText } from "./textStats";

describe("countText", () => {
  it("counts the established Word Counter values and duration estimates", () => {
    expect(countText("Hello world.\n\nSecond paragraph!")).toEqual({
      characters: 31,
      charactersNoSpaces: 27,
      words: 4,
      sentences: 2,
      paragraphs: 2,
      readingTime: 1,
      speakingTime: 1,
    });
  });

  it("returns zero counts for empty or whitespace-only text", () => {
    expect(countText(" \n\t ")).toEqual({
      characters: 4,
      charactersNoSpaces: 0,
      words: 0,
      sentences: 0,
      paragraphs: 0,
      readingTime: 0,
      speakingTime: 0,
    });
  });

  it("keeps the reading and speaking estimates at 200 and 130 words per minute", () => {
    const words = (count: number) => Array.from({ length: count }, () => "word").join(" ");
    expect(countText(words(200))).toMatchObject({ readingTime: 1, speakingTime: 2 });
    expect(countText(words(201))).toMatchObject({ readingTime: 2, speakingTime: 2 });
    expect(countText(words(130))).toMatchObject({ readingTime: 1, speakingTime: 1 });
    expect(countText(words(131))).toMatchObject({ readingTime: 1, speakingTime: 2 });
  });

  it("analyzes sentence lengths using punctuation-separated sentences", () => {
    expect(countSentences("Hello world. This is a test!" )).toEqual({ sentences: 2, averageWords: "3.0", longestWords: 4, shortestWords: 2 });
    expect(countSentences("..." )).toEqual({ sentences: 0, averageWords: "0.0", longestWords: 0, shortestWords: 0 });
  });

  it("counts an emoji as one character, ignores lone dashes as words and does not split decimals", () => {
    expect(countText("Pi is 3.14 - ok 🎉. ")).toMatchObject({ characters: 19, words: 4, sentences: 1 });
    expect(countSentences("It costs 3.50 at example.com. Done.")).toMatchObject({ sentences: 2, longestWords: 5 });
  });
});