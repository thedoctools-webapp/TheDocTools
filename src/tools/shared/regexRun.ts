// Runs a typed pattern over typed text with fixed limits. Pure, so it runs in the worker and in Node tests.
// In the browser it is only ever called inside the terminable worker (see regexWorker).
export interface RegexInput { pattern: string; flags: string; text: string; replacement?: string }
export interface RegexMatch { match: string; index: number; groups: (string | undefined)[]; named: [string, string | undefined][] }
export interface RegexOutcome {
  /** The first REGEX_LIMITS.matches matches. */
  matches: RegexMatch[];
  /** Every match, including those not listed. */
  count: number;
  error: string;
  /** The text after replacing; equal to the text when there is an error. */
  replaced: string;
}

export const REGEX_LIMITS = { pattern: 512, flags: 8, text: 50_000, replacement: 10_000, matches: 500, output: 20_000_000 } as const;

const failure = (text: string, error: string): RegexOutcome => ({ matches: [], count: 0, error, replaced: text });

export function evaluateRegex(input: RegexInput): RegexOutcome {
  const { pattern, flags, text, replacement = "" } = input;
  if (pattern.length > REGEX_LIMITS.pattern) return failure(text, `Pattern is too long (maximum ${REGEX_LIMITS.pattern} characters).`);
  if (text.length > REGEX_LIMITS.text) return failure(text, `Text is too long (maximum ${REGEX_LIMITS.text.toLocaleString("en-US")} characters).`);
  if (replacement.length > REGEX_LIMITS.replacement) return failure(text, `Replacement is too long (maximum ${REGEX_LIMITS.replacement.toLocaleString("en-US")} characters).`);
  if (flags.length > REGEX_LIMITS.flags || !/^[dgimsuvy]*$/.test(flags) || new Set(flags).size !== flags.length) return failure(text, "Flags can be d, g, i, m, s, u, v and y, each at most once.");
  let regex: RegExp;
  try { regex = new RegExp(pattern, flags); }
  catch (error) { return failure(text, error instanceof Error ? error.message : "Invalid regular expression."); }

  const matches: RegexMatch[] = [];
  let count = 0;
  const keep = (m: RegExpExecArray) => {
    count += 1;
    if (matches.length < REGEX_LIMITS.matches) matches.push({ match: m[0], index: m.index, groups: m.slice(1), named: m.groups ? Object.entries(m.groups) : [] });
  };
  if (regex.global) {
    const byCodePoint = regex.unicode || flags.includes("v");
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      keep(m);
      // An empty match would be found again forever; step over one whole character (not half of an emoji).
      if (m[0].length === 0) regex.lastIndex += byCodePoint && (text.codePointAt(regex.lastIndex) ?? 0) > 0xffff ? 2 : 1;
    }
  } else {
    const m = regex.exec(text);
    if (m) keep(m);
  }

  // Each "$" in the replacement can stand for the whole text, so this is an upper limit on the result size.
  const references = replacement.split("$").length - 1;
  if (replacement && count * (replacement.length + references * text.length) + text.length > REGEX_LIMITS.output) {
    return { matches, count, error: "The replaced text would be too large to build. Narrow the pattern or shorten the replacement.", replaced: text };
  }
  return { matches, count, error: "", replaced: text.replace(new RegExp(pattern, flags), replacement) };
}

/** A literal piece of text as a pattern that matches exactly that text (safe with and without the u flag). */
export const escapeForPattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A literal replacement: "$&" and "$1" stay the characters typed instead of standing for the match. */
export const literalReplacement = (text: string) => text.replace(/\$/g, "$$$$");
