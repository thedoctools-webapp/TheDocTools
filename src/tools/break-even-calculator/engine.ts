import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface BreakEvenOptions { fixed: string; price: string; variable: string }

function number(value: string, label: string): number {
  if (!value.trim() || !Number.isFinite(Number(value))) throw new InvalidTextInput(`Enter a valid ${label}.`);
  return Number(value);
}

export function calculateBreakEven(options: BreakEvenOptions): string {
  const fixedCosts = number(options.fixed, "fixed costs");
  const price = number(options.price, "price per unit");
  const variableCost = number(options.variable, "variable cost per unit");
  if (fixedCosts < 0) throw new InvalidTextInput("Fixed costs cannot be negative.");
  if (price <= 0) throw new InvalidTextInput("Price per unit must be greater than zero.");
  if (variableCost < 0) throw new InvalidTextInput("Variable cost per unit cannot be negative.");
  const contribution = price - variableCost;
  if (contribution <= 0) throw new InvalidTextInput("Price per unit must be greater than variable cost per unit.");
  const units = Math.ceil(fixedCosts / contribution);
  const revenue = units * price;
  if (!Number.isSafeInteger(units) || !Number.isFinite(revenue)) throw new InvalidTextInput("These values are outside the supported calculation range.");
  return `Fixed Costs: $${fixedCosts.toLocaleString()}\nPrice/Unit: $${price}\nVariable Cost/Unit: $${variableCost}\nContribution Margin: $${contribution}\n\nBreak-even Units: ${units}\nBreak-even Revenue: $${revenue.toLocaleString()}`;
}

export function run(_input: string, options: BreakEvenOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateBreakEven(options), ctx, { working: "Calculating break-even point", done: "Break-even estimate ready", failed: "Break-even calculation" });
}