import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { READING_WPM, SPEAKING_WPM, formatMinutes, listWords } from "../shared/textStats";

export interface ReadingTimeOptions { wpm: number }
export const DEFAULT_READING_TIME_OPTIONS: ReadingTimeOptions = { wpm: READING_WPM };
export const MIN_WPM = 50;
export const MAX_WPM = 1000;

export const isValidWpm = (wpm: number) => Number.isInteger(wpm) && wpm >= MIN_WPM && wpm <= MAX_WPM;

export function readingTime(text: string, wpm: number): { words: number; read: string; speak: string } {
  const words = listWords(text).length;
  return { words, read: formatMinutes(words / wpm), speak: formatMinutes(words / SPEAKING_WPM) };
}

export function readingTimeReport(text: string, options: ReadingTimeOptions): string {
  if (!isValidWpm(options.wpm)) throw new InvalidTextInput(`Reading speed must be a whole number from ${MIN_WPM} to ${MAX_WPM} words per minute.`);
  const result = readingTime(text, options.wpm);
  if (result.words === 0) throw new InvalidTextInput("Enter some text first.");
  return `Words: ${result.words}\nReading time: ${result.read} (at ${options.wpm} words per minute)\nSpeaking time: ${result.speak} (at ${SPEAKING_WPM} words per minute)`;
}

export function run(input: string, options: ReadingTimeOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => readingTimeReport(text, { ...DEFAULT_READING_TIME_OPTIONS, ...options }), ctx, { working: "Estimating time", done: "Estimate ready", failed: "Reading time" });
}
