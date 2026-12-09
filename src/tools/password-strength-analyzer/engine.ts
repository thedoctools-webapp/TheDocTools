import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { estimatePasswordStrength } from "../shared/passwordStrength";

export type StrengthOptions = Record<string, never>;

/** The report never repeats the password, so it is safe to copy or download. */
export function strengthReport(input: string): string {
  const password = input.replace(/\r?\n$/, "");
  if (password.length === 0) throw new InvalidTextInput("Enter a password to analyze.");
  if (/[\r\n]/.test(password)) throw new InvalidTextInput("Enter one password on a single line.");
  const result = estimatePasswordStrength(password);
  const lines = [
    `Strength: ${result.level}`,
    `Estimated guessing effort: about ${result.bits} bits`,
    `Length: ${result.length} characters`,
    `Character types: ${result.characterTypes.join(", ")}`,
    "",
    "Findings:",
    ...(result.findings.length ? result.findings.map((finding) => `- ${finding}`) : ["- No common patterns found."]),
  ];
  if (result.suggestions.length) lines.push("", "Suggestions:", ...result.suggestions.map((tip) => `- ${tip}`));
  lines.push("", "This is an estimate. It cannot tell whether the password contains names, dictionary words or has appeared in a data leak.");
  return lines.join("\n");
}

export function run(input: string, _options: StrengthOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, strengthReport, ctx, { working: "Analyzing password", done: "Analysis ready", failed: "Password analysis" });
}
