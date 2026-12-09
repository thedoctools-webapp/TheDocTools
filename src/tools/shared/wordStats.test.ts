// @vitest-environment node
import { describe, expect, it } from "vitest";
import { countWords } from "./pdfText";
import { englishSyllables, formatMinutes, listWords, splitSentences } from "./textStats";
import { statisticsReport, textStatistics } from "../text-statistics/engine";
import { wordFrequencyCsv } from "../word-frequency-analyzer/engine";
import { extractKeywords, keywordReport } from "../keyword-extractor/engine";
import { readingTimeReport } from "../reading-time-calculator/engine";
import { syllableReport, syllableTotals } from "../syllable-counter/engine";
import { analyzeSentences, complexityReport } from "../sentence-complexity/engine";

describe("shared word and sentence reading", () => {
  it("keeps apostrophes and hyphens inside a word and reads every alphabet", () => {
    expect(listWords("Don't stop, well-known café - Привет 日本")).toEqual(["Don't", "stop", "well-known", "café", "Привет", "日本"]);
  });
  it("splits text written without spaces into words, the same for typed and PDF text", () => {
    const japanese = "今日は晴れです";
    expect(listWords(japanese).length).toBeGreaterThan(1);
    expect(listWords(japanese).join("")).toBe(japanese);
    expect(countWords(`Hello ${japanese} 3.14`)).toBe(listWords(`Hello ${japanese} 3.14`).length);
  });
  it("does not split sentences at decimals or web addresses", () => {
    expect(splitSentences("Pi is 3.14 today. Visit example.com now! \"Really?\" Yes")).toEqual(["Pi is 3.14 today", "Visit example.com now", "\"Really", "Yes"]);
    expect(splitSentences("Title\n\nBody text")).toHaveLength(2);
    expect(splitSentences("今日は晴れ。明日は雨。")).toHaveLength(2);
  });
  it("estimates English syllables and refuses to guess other alphabets", () => {
    expect(["cat", "water", "beautiful", "the", "make", "café"].map(englishSyllables)).toEqual([1, 2, 3, 1, 1, 2]);
    expect(["wanted", "jumped", "boxes", "makes", "table", "piano", "nation", "radio", "video", "actual", "quality", "résumé", "people", "special"].map(englishSyllables)).toEqual([2, 1, 2, 1, 2, 3, 2, 3, 3, 3, 3, 3, 2, 2]);
    expect(englishSyllables("Привет")).toBeNull();
    expect(englishSyllables("123")).toBeNull();
  });
  it("formats durations without a 60 second remainder", () => {
    expect([0.5, 1, 1.5, 1.999].map(formatMinutes)).toEqual(["30 sec", "1 min", "1 min 30 sec", "2 min"]);
  });
});

describe("text statistics", () => {
  it("counts letters, capitals and punctuation of every language and emoji as one character", () => {
    const s = textStatistics("Élan, Привет! 🎉 12");
    expect(s).toMatchObject({ characters: 18, words: 3, letters: 10, uppercase: 2, lowercase: 8, digits: 2, punctuation: 2, spaces: 3, longestWord: "Привет" });
  });
  it("reports zero lines for empty text and requires text for a report", () => {
    expect(textStatistics("").lines).toBe(0);
    expect(textStatistics("a\nb").lines).toBe(2);
    expect(() => statisticsReport("  ")).toThrow(/Enter some text/);
  });
});

describe("word frequency", () => {
  const defaults = { caseSensitive: false, includeNumbers: false };
  it("counts words named like built-in properties", () => {
    expect(wordFrequencyCsv("constructor constructor toString __proto__ a", defaults)).toBe("Word,Count,Share\nconstructor,2,40.00%\ntostring,1,20.00%\n__proto__,1,20.00%\na,1,20.00%");
  });
  it("follows the case and number settings", () => {
    expect(wordFrequencyCsv("The the 42", defaults)).toBe("Word,Count,Share\nthe,2,100.00%");
    expect(wordFrequencyCsv("The the 42", { caseSensitive: true, includeNumbers: true })).toBe("Word,Count,Share\nThe,1,33.33%\nthe,1,33.33%\n42,1,33.33%");
    expect(() => wordFrequencyCsv("42 7", defaults)).toThrow(/Include numbers/);
  });
});

describe("keyword extractor", () => {
  it("uses the typed count and length and skips English filler words", () => {
    expect(extractKeywords("the cat and the dog and the résumé résumé cat cat", { top: 2, minLength: 3 })).toEqual([["cat", 3], ["résumé", 2]]);
    expect(keywordReport("привет привет мир", { top: 5, minLength: 4 })).toBe("привет: 2");
  });
  it("rejects settings outside the range", () => {
    expect(() => extractKeywords("a", { top: 0, minLength: 4 })).toThrow(/1 to 100/);
    expect(() => extractKeywords("a", { top: 5, minLength: Number.NaN })).toThrow(/1 to 20/);
  });
});

describe("reading time", () => {
  it("divides words by the typed speed", () => {
    const text = Array.from({ length: 450 }, () => "word").join(" ");
    expect(readingTimeReport(text, { wpm: 225 })).toBe("Words: 450\nReading time: 2 min (at 225 words per minute)\nSpeaking time: 3 min 28 sec (at 130 words per minute)");
    expect(readingTimeReport(text, { wpm: 450 })).toContain("Reading time: 1 min (at 450");
  });
  it("rejects a speed outside the range instead of dividing by it", () => {
    expect(() => readingTimeReport("a b", { wpm: 0 })).toThrow(/50 to 1000/);
  });
});

describe("syllable counter", () => {
  it("counts a haiku line by line", () => {
    expect(syllableReport("An old silent pond\nA frog jumps into the pond")).toBe("Syllables (English estimate): 12\nWords: 10\nAverage per counted word: 1.20\n\nLine 1: 5 | An (1) old (1) silent (2) pond (1)\nLine 2: 7 | A (1) frog (1) jumps (1) into (2) the (1) pond (1)");
  });
  it("lists non-English words as not counted rather than zero", () => {
    expect(syllableTotals("water Привет")).toMatchObject({ words: 2, counted: 1, notCounted: 1, syllables: 2, average: "2.00" });
    expect(() => syllableReport("Привет мир")).toThrow(/a to z/);
  });
});

describe("sentence complexity", () => {
  it("scores English text with the Flesch formulas", () => {
    const result = analyzeSentences("The cat sat on the mat. The dog ran.");
    expect(result).toMatchObject({ sentences: 2, words: 9, averageWords: 4.5 });
    // 9 words, 9 syllables, 2 sentences: 206.835 - 1.015 * 4.5 - 84.6 * 1 = 117.67
    expect(result.readability?.ease).toBeCloseTo(117.67, 1);
    expect(result.readability?.label).toBe("Very easy");
    expect(result.readability?.grade).toBe(0);
    expect(result.longest[0]).toEqual({ text: "The cat sat on the mat", words: 6 });
  });
  it("gives no readability score for non-English text", () => {
    expect(analyzeSentences("Привет мир. Как дела?").readability).toBeNull();
    expect(complexityReport("Привет мир. Как дела?")).toContain("Readability scores: not calculated");
  });
});
