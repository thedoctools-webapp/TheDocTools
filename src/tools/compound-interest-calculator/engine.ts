import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface CompoundOptions { principal: string; rate: string; years: string; compound: string }
const FREQUENCIES: Record<string, string> = { "1": "Annually", "4": "Quarterly", "12": "Monthly", "365": "Daily" };

function number(value: string, label: string): number {
  if (!value.trim() || !Number.isFinite(Number(value))) throw new InvalidTextInput(`Enter a valid ${label}.`);
  return Number(value);
}

export function calculateCompound(options: CompoundOptions): string {
  const principal = number(options.principal, "principal");
  const ratePct = number(options.rate, "annual rate");
  const years = number(options.years, "number of years");
  if (principal <= 0) throw new InvalidTextInput("Principal must be greater than zero.");
  if (ratePct < 0 || ratePct > 1000) throw new InvalidTextInput("Annual rate must be between 0% and 1000%.");
  if (years <= 0 || years > 200) throw new InvalidTextInput("Years must be greater than 0 and at most 200.");
  if (!FREQUENCIES[options.compound]) throw new InvalidTextInput("Choose how often interest compounds.");
  const n = Number(options.compound);
  const total = principal * Math.pow(1 + ratePct / 100 / n, n * years);
  if (!Number.isFinite(total)) throw new InvalidTextInput("These values are outside the supported calculation range.");
  const interest = total - principal;
  return `Principal: $${principal.toLocaleString("en-US")}\nRate: ${ratePct}%\nPeriod: ${years} years\nCompounding: ${FREQUENCIES[options.compound]} (${n}x/year)\n\nFinal Amount: $${total.toFixed(2)}\nInterest Earned: $${interest.toFixed(2)}\nTotal Growth: ${((total / principal - 1) * 100).toFixed(1)}%`;
}

export function run(_input: string, options: CompoundOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateCompound(options), ctx, { working: "Calculating compound interest", done: "Compound interest estimate ready", failed: "Compound interest calculation" });
}
