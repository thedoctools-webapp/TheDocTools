export interface TextStats {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  sentences: number;
  paragraphs: number;
  readingTime: number;
  speakingTime: number;
}

export interface SentenceStats {
  sentences: number;
  averageWords: string;
  longestWords: number;
  shortestWords: number;
}

export function countSentences(input: string): SentenceStats {
  const sentences = input.split(/[.!?]+/u).filter((sentence) => sentence.trim().length > 0);
  const wordCounts = sentences.map((sentence) => sentence.trim().split(/\s+/u).length);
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
  const words = trimmed ? trimmed.split(/\s+/u).length : 0;
  return {
    characters: input.length,
    charactersNoSpaces: input.replace(/\s/gu, "").length,
    words,
    sentences: trimmed ? (trimmed.match(/[.!?]+/gu) ?? []).length || 1 : 0,
    paragraphs: trimmed ? trimmed.split(/\n\s*\n/u).filter(Boolean).length : 0,
    readingTime: Math.ceil(words / 200),
    speakingTime: Math.ceil(words / 130),
  };
}