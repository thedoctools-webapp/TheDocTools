import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface SalesTaxOptions { amount: string; rate: string }

function number(value: string, label: string): number {
  if (!value.trim() || !Number.isFinite(Number(value))) throw new InvalidTextInput(`Enter a valid ${label}.`);
  return Number(value);
}

export function calculateSalesTax(options: SalesTaxOptions): string {
  const amount = number(options.amount, "amount");
  const rate = number(options.rate, "tax rate");
  if (amount < 0) throw new InvalidTextInput("Amount cannot be negative.");
  if (rate < 0) throw new InvalidTextInput("Tax rate cannot be negative.");
  const tax = amount * rate / 100;
  const total = amount + tax;
  if (![tax, total].every(Number.isFinite)) throw new InvalidTextInput("These values are outside the supported calculation range.");
  return `Subtotal: $${amount.toFixed(2)}\nTax Rate: ${rate}%\nTax Amount: $${tax.toFixed(2)}\nTotal: $${total.toFixed(2)}`;
}

export function run(_input: string, options: SalesTaxOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateSalesTax(options), ctx, { working: "Calculating sales tax", done: "Tax total ready", failed: "Sales tax calculation" });
}