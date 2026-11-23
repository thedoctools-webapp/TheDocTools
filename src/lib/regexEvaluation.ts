export interface RegexEvaluationInput {
  pattern: string;
  flags: string;
  text: string;
  replacement?: string;
}

export interface RegexMatchResult {
  match: string;
  index: number;
  groups: string[];
}

export interface RegexEvaluationResult {
  matches: RegexMatchResult[];
  error: string;
  highlighted: string;
  replaceResult: string;
  count: number;
  truncated: boolean;
}

export const REGEX_LIMITS = {
  pattern: 512,
  flags: 16,
  text: 50_000,
  replacement: 10_000,
  matches: 500,
} as const;

function failure(text: string, error: string): RegexEvaluationResult {
  return { matches: [], error, highlighted: text, replaceResult: text, count: 0, truncated: false };
}

export function evaluateRegex(input: RegexEvaluationInput): RegexEvaluationResult {
  const { pattern, flags, text, replacement = "" } = input;
  if (pattern.length > REGEX_LIMITS.pattern) {
    return failure(text, `Pattern is too long (maximum ${REGEX_LIMITS.pattern} characters).`);
  }
  if (flags.length > REGEX_LIMITS.flags) {
    return failure(text, `Flags are too long (maximum ${REGEX_LIMITS.flags} characters).`);
  }
  if (text.length > REGEX_LIMITS.text) {
    return failure(text, `Text is too long (maximum ${REGEX_LIMITS.text} characters).`);
  }
  if (replacement.length > REGEX_LIMITS.replacement) {
    return failure(text, `Replacement is too long (maximum ${REGEX_LIMITS.replacement} characters).`);
  }

  try {
    const regex = new RegExp(pattern, flags);
    const matches: RegexMatchResult[] = [];
    let match: RegExpExecArray | null;
    let truncated = false;

    if (flags.includes("g")) {
      while ((match = regex.exec(text)) !== null) {
        if (matches.length === REGEX_LIMITS.matches) {
          truncated = true;
          break;
        }
        matches.push({ match: match[0], index: match.index, groups: match.slice(1) });
        if (match[0].length === 0) regex.lastIndex++;
      }
    } else {
      match = regex.exec(text);
      if (match) matches.push({ match: match[0], index: match.index, groups: match.slice(1) });
    }

    if (truncated) {
      return {
        matches,
        error: `More than ${REGEX_LIMITS.matches} matches. Narrow the pattern before continuing.`,
        highlighted: text,
        replaceResult: text,
        count: matches.length,
        truncated: true,
      };
    }

    const parts: string[] = [];
    let lastEnd = 0;
    for (const item of matches) {
      parts.push(text.slice(lastEnd, item.index), `\u00AB${item.match}\u00BB`);
      lastEnd = item.index + item.match.length;
    }
    parts.push(text.slice(lastEnd));

    return {
      matches,
      error: "",
      highlighted: matches.length ? parts.join("") : text,
      replaceResult: text.replace(new RegExp(pattern, flags), replacement),
      count: matches.length,
      truncated,
    };
  } catch (error) {
    return failure(text, error instanceof Error ? error.message : "Invalid regular expression.");
  }
}