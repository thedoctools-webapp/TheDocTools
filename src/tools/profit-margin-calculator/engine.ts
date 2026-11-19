import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface MarginOptions { cost: string; revenue: string }

function number(value: string, label: string): number {
  if (!value.trim() || !Number.isFinite(Number(value))) throw new InvalidTextInput(`Enter a valid ${label}.`);
  return Number(value);
}

export function calculateMargin(options: MarginOptions): string {
  const cost = number(options.cost, "cost");
  const revenue = number(options.revenue, "revenue");
  if (cost < 0) throw new InvalidTextInput("Cost cannot be negative.");
  if (revenue <= 0) throw new InvalidTextInput("Revenue must be greater than zero.");
  const profit = revenue - cost;
  const margin = profit / revenue * 100;
  const markup = cost === 0 ? "n/a (cost is zero)" : `${(profit / cost * 100).toFixed(2)}%`;
  return `Cost: $${cost.toLocaleString("en-US")}\nRevenue: $${revenue.toLocaleString("en-US")}\nProfit: $${profit.toFixed(2)}\n\nProfit Margin: ${margin.toFixed(2)}%\nMarkup: ${markup}`;
}

export function run(_input: string, options: MarginOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateMargin(options), ctx, { working: "Calculating profit margin", done: "Profit margin ready", failed: "Profit margin calculation" });
}
