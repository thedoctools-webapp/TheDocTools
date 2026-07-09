/**
 * Phase 4 | DocTools editorial voice guardrails.
 *
 * Small runtime helpers that codify the style guide so the audit script and
 * dev-time assertions catch drift. See docs/content/style-guide.md.
 */

/** Phrases we never ship in tool copy. */
export const FORBIDDEN_PHRASES: RegExp[] = [
  /\bem[- ]?dash\b/i,
  /—/, // literal em-dash
  /\bLovable App\b/,
  /\bLovable Generated Project\b/,
  /\bclick here\b/i,
  /\bworld[- ]class\b/i,
  /\bcutting[- ]edge\b/i,
  /\bunleash\b/i,
  /\brevolutionary\b/i,
  /\bgame[- ]changer\b/i,
];

/** Every tool page must reassure that processing is local. */
export const PRIVACY_MARKERS: RegExp[] = [
  /\bin your browser\b/i,
  /\blocally\b/i,
  /\bno upload\b/i,
  /\bnever (?:leaves|uploads?)\b/i,
];

export interface VoiceReport {
  forbiddenHits: { phrase: string; where: string }[];
  missingPrivacy: boolean;
}

export function checkVoice(fields: Record<string, string | undefined>): VoiceReport {
  const forbiddenHits: VoiceReport["forbiddenHits"] = [];
  let joined = "";
  for (const [where, value] of Object.entries(fields)) {
    if (!value) continue;
    joined += " " + value;
    for (const rx of FORBIDDEN_PHRASES) {
      if (rx.test(value)) forbiddenHits.push({ phrase: rx.source, where });
    }
  }
  const missingPrivacy = !PRIVACY_MARKERS.some((rx) => rx.test(joined));
  return { forbiddenHits, missingPrivacy };
}

/** Flesch reading-ease (0-100, higher = easier). Local, no deps. */
export function fleschReadingEase(text: string): number {
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0).length || 1;
  const words = text.split(/\s+/).filter(Boolean);
  const wordCount = words.length || 1;
  const syllables = words.reduce((n, w) => n + countSyllables(w), 0);
  return 206.835 - 1.015 * (wordCount / sentences) - 84.6 * (syllables / wordCount);
}

function countSyllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  const groups = w.replace(/e\b/, "").match(/[aeiouy]+/g);
  return Math.max(1, groups?.length ?? 1);
}
