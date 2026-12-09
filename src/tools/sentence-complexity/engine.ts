import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { englishSyllables, listWords, splitSentences } from "../shared/textStats";

export interface Readability { ease: number; grade: number; label: string }
export interface SentenceComplexity { sentences: number; words: number; averageWords: number; readability: Readability | null; longest: { text: string; words: number }[] }

const easeLabel = (score: number) => (score >= 90 ? "Very easy" : score >= 70 ? "Easy" : score >= 60 ? "Standard" : score >= 50 ? "Fairly difficult" : score >= 30 ? "Difficult" : "Very difficult");

export function analyzeSentences(text: string): SentenceComplexity {
  const sentences = splitSentences(text).map((sentence) => ({ text: sentence, words: listWords(sentence).length }));
  const words = listWords(text);
  const syllables = words.map(englishSyllables);
  const english = syllables.filter((value): value is number => value !== null);
  // The Flesch formulas are calibrated for English. They are only reported when nearly every word can be estimated.
  const usable = sentences.length > 0 && words.length > 0 && english.length / words.length >= 0.9;
  let readability: Readability | null = null;
  if (usable) {
    const wordsPerSentence = words.length / sentences.length;
    const syllablesPerWord = english.reduce((sum, value) => sum + value, 0) / english.length;
    const ease = 206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord;
    readability = { ease, grade: Math.max(0, 0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59), label: easeLabel(ease) };
  }
  return {
    sentences: sentences.length,
    words: words.length,
    averageWords: sentences.length ? words.length / sentences.length : 0,
    readability,
    longest: [...sentences].sort((a, b) => b.words - a.words).slice(0, 5),
  };
}

export function complexityReport(text: string): string {
  const result = analyzeSentences(text);
  if (result.words === 0) throw new InvalidTextInput("Enter some sentences first.");
  return [
    `Sentences: ${result.sentences}`,
    `Words: ${result.words}`,
    `Average words per sentence: ${result.averageWords.toFixed(1)}`,
    ...(result.readability
      ? [`Flesch Reading Ease: ${result.readability.ease.toFixed(0)} (${result.readability.label})`, `Flesch-Kincaid Grade Level: ${result.readability.grade.toFixed(1)}`, "Readability scores are estimates for English text."]
      : ["Readability scores: not calculated. The Flesch formulas are for English, and too many of these words are not written with the letters a to z."]),
    "",
    "Longest sentences:",
    ...result.longest.map((sentence, index) => `${index + 1}. ${sentence.words} words: ${sentence.text}`),
  ].join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, complexityReport, ctx, { working: "Analyzing sentences", done: "Analysis ready", failed: "Sentence analysis" });
}
