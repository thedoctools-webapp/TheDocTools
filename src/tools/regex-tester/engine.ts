import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";
import { REGEX_LIMITS, type RegexInput, type RegexOutcome } from "../shared/regexRun";

export interface RegexTesterOptions { pattern: string; flags: string; mode: "match" | "replace"; replacement: string }
export const DEFAULT_REGEX_TESTER_OPTIONS: RegexTesterOptions = { pattern: "", flags: "g", mode: "match", replacement: "" };
/** How the pattern is run. In the browser this is always the terminable worker. */
export type Evaluate = (input: RegexInput) => RegexOutcome | Promise<RegexOutcome>;

const quoted = (value: string | undefined) => (value === undefined ? "(did not take part)" : JSON.stringify(value));

/** The match list as plain text: where each match starts (counted in UTF-16 units, as JavaScript does) and what each group caught. */
export function matchReport(outcome: RegexOutcome): string {
  const lines = [`${outcome.count.toLocaleString("en-US")} match${outcome.count === 1 ? "" : "es"}`];
  outcome.matches.forEach((m, i) => {
    lines.push(`${i + 1}. ${quoted(m.match)} at index ${m.index}`);
    m.groups.forEach((group, g) => lines.push(`   group ${g + 1}: ${quoted(group)}`));
    m.named.forEach(([name, value]) => lines.push(`   group named ${name}: ${quoted(value)}`));
  });
  if (outcome.count > outcome.matches.length) lines.push(`Only the first ${REGEX_LIMITS.matches} matches are listed.`);
  return lines.join("\n");
}

export function run(input: string, options: RegexTesterOptions, ctx: EngineContext, evaluate: Evaluate): Promise<EngineResult<string>> {
  return runTextTransform(input, async (text) => {
    const o = { ...DEFAULT_REGEX_TESTER_OPTIONS, ...options };
    if (o.pattern === "") throw new InvalidTextInput("Enter a pattern first.");
    const outcome = await evaluate({ pattern: o.pattern, flags: o.flags, text, replacement: o.mode === "replace" ? o.replacement : "" });
    if (outcome.error) throw new InvalidTextInput(outcome.error);
    return o.mode === "replace" ? outcome.replaced : matchReport(outcome);
  }, ctx, { working: "Running the pattern", done: "Pattern checked", failed: "Pattern check" });
}
