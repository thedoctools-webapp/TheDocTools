/** One reading and one speaking speed for every tool that estimates time. */
export const READING_WPM = 225;
export const SPEAKING_WPM = 130;

export interface TextStats {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  sentences: number;
  paragraphs: number;
  readingTime: string;
  speakingTime: string;
}

export interface SentenceStats {
  sentences: number;
  averageWords: string;
  longestWords: number;
  shortestWords: number;
}

/** Visible characters: an emoji or an accented letter counts once. */
export function countGraphemes(text: string): number {
  const Segmenter = (Intl as unknown as { Segmenter?: new (locale?: string, options?: { granularity: "grapheme" }) => { segment(input: string): Iterable<unknown> } }).Segmenter;
  // Plain ASCII needs no segmenting, which keeps live counts fast on long text.
  if (!/[^\x00-\x7F]/.test(text)) return text.replace(/\r\n/g, "\n").length;
  if (!Segmenter) return Array.from(text).length;
  let total = 0;
  for (const _part of new Segmenter(undefined, { granularity: "grapheme" }).segment(text)) total += 1;
  return total;
}

export function countSentences(input: string): SentenceStats {
  const sentences = splitSentences(input);
  const wordCounts = sentences.map((sentence) => listWords(sentence).length);
  const totalWords = wordCounts.reduce((sum, count) => sum + count, 0);
  return {
    sentences: sentences.length,
    averageWords: (sentences.length ? totalWords / sentences.length : 0).toFixed(1),
    longestWords: Math.max(...wordCounts, 0),
    shortestWords: wordCounts.length > 0 ? Math.min(...wordCounts) : 0,
  };
}

export function countText(input: string): TextStats {
  const trimmed = input.trim();
  const words = listWords(input).length;
  return {
    characters: countGraphemes(input),
    charactersNoSpaces: countGraphemes(input.replace(/\s/gu, "")),
    words,
    sentences: splitSentences(input).length,
    paragraphs: trimmed ? trimmed.split(/\n\s*\n/u).filter(Boolean).length : 0,
    readingTime: formatMinutes(words / READING_WPM),
    speakingTime: formatMinutes(words / SPEAKING_WPM),
  };
}
/** A word in any language: letters, marks, digits, with apostrophes or hyphens allowed inside ("don't", "well-known"); a number such as 3.14 or 1,000 and a name such as example.com are one word. */
const WORD_PATTERN = /[\p{L}\p{M}\p{N}_]+(?:['\u2019\-.][\p{L}\p{M}\p{N}_]+|(?<=\p{N}),(?=\p{N})[\p{L}\p{M}\p{N}_]+)*/gu;

/** Scripts written without spaces between words; a run of them is split by the browser's word segmenter where it has one. */
const UNSPACED_SCRIPT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
type WordSegmenter = { segment(input: string): Iterable<{ segment: string; isWordLike?: boolean }> };
const wordSegmenter: WordSegmenter | null = (() => {
  const Segmenter = (Intl as unknown as { Segmenter?: new (locale?: string, options?: { granularity: "word" }) => WordSegmenter }).Segmenter;
  return Segmenter ? new Segmenter(undefined, { granularity: "word" }) : null;
})();

/** The one word list every counter uses, typed text and PDF text alike. */
export function listWords(text: string): string[] {
  const tokens = text.match(WORD_PATTERN) ?? [];
  if (!wordSegmenter || !UNSPACED_SCRIPT.test(text)) return tokens;
  const words: string[] = [];
  for (const token of tokens) {
    if (!UNSPACED_SCRIPT.test(token)) { words.push(token); continue; }
    let found = false;
    for (const part of wordSegmenter.segment(token)) if (part.isWordLike) { words.push(part.segment); found = true; }
    if (!found) words.push(token);
  }
  return words;
}

/** Sentences end at . ! ? or an ellipsis followed by a space or the end, at CJK full stops, or at a blank line. "3.14" and "example.com" are not breaks. */
export function splitSentences(text: string): string[] {
  return text.split(/(?:[.!?\u2026]+["'\u201D\u2019)\]]*(?=\s|$)|[\u3002\uFF01\uFF1F]+|\n\s*\n)/u).map((part) => part.replace(/\s+/gu, " ").trim()).filter((part) => listWords(part).length > 0);
}

/** Counts each word in a Map so words such as "constructor" are counted like any other. */
export function countOccurrences(words: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return counts;
}

/**
 * Estimated syllables of an English word, or null when the word has no letters from a to z to estimate from.
 * Counts vowel groups, drops a silent final e / -ed / -es, and adds one for vowel pairs usually said apart (piano, radio, video, actual).
 */
export function englishSyllables(word: string): number | null {
  const decomposed = word.normalize("NFD").toLowerCase();
  let letters = decomposed.replace(/[^a-z]/g, "");
  if (!letters) return null;
  if (letters.length <= 3) return 1;
  // An accented final e (café, résumé) is spoken, so it is never treated as silent.
  if (!/e[\u0300-\u036f]+$/.test(decomposed)) letters = letters.replace(/(?:[^laeiouysxzcgh]es|[^td]ed|[^laeiouy]e)$/, (ending) => ending[0]);
  letters = letters.replace(/^y/, "");
  const groups = letters.match(/[aeiouy]+/g)?.length ?? 0;
  const apart = letters.match(/(?:[^ct]|^)ia|(?:[^tscg]|^)io|(?:[^p]|^)eo|[^qg]ua/g)?.length ?? 0;
  return Math.max(1, groups + apart);
}

/** "45 sec", "3 min" or "3 min 20 sec" for a duration in minutes. */
export function formatMinutes(minutes: number): string {
  const totalSeconds = Math.round(minutes * 60);
  if (totalSeconds < 60) return `${totalSeconds} sec`;
  const min = Math.floor(totalSeconds / 60);
  const sec = totalSeconds % 60;
  return sec ? `${min} min ${sec} sec` : `${min} min`;
}
