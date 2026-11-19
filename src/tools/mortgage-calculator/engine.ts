import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface MortgageOptions { price: string; down: string; rate: string; years: string }

function number(value: string, label: string): number {
  if (!value.trim() || !Number.isFinite(Number(value))) throw new InvalidTextInput(`Enter a valid ${label}.`);
  return Number(value);
}

export function calculateMortgage(options: MortgageOptions): string {
  const price = number(options.price, "home price");
  const downPercent = number(options.down, "down payment percentage");
  const annualRate = number(options.rate, "interest rate");
  const years = number(options.years, "loan term");
  if (price <= 0) throw new InvalidTextInput("Home price must be greater than zero.");
  if (downPercent < 0 || downPercent > 100) throw new InvalidTextInput("Down payment must be from 0% to 100%.");
  if (annualRate < 0) throw new InvalidTextInput("Interest rate cannot be negative.");
  if (!Number.isInteger(years) || years < 1 || years > 100) throw new InvalidTextInput("Loan term must be a whole number from 1 to 100 years.");
  const downAmount = price * downPercent / 100;
  const principal = price - downAmount;
  const months = years * 12;
  const monthlyRate = annualRate / 1200;
  const factor = Math.pow(1 + monthlyRate, months);
  const monthlyPayment = monthlyRate === 0 ? principal / months : principal * monthlyRate * factor / (factor - 1);
  const totalPaid = monthlyPayment * months;
  if (![downAmount, principal, monthlyPayment, totalPaid].every(Number.isFinite)) throw new InvalidTextInput("These values are outside the supported calculation range.");
  return `Home Price: $${price.toLocaleString()}\nDown Payment: $${downAmount.toLocaleString()} (${downPercent}%)\nLoan Amount: $${principal.toLocaleString()}\n\nMonthly Payment: $${monthlyPayment.toFixed(2)}\nTotal Paid: $${totalPaid.toFixed(2)}\nTotal Interest: $${(totalPaid - principal).toFixed(2)}`;
}

export function run(_input: string, options: MortgageOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateMortgage(options), ctx, { working: "Calculating mortgage estimate", done: "Mortgage estimate ready", failed: "Mortgage calculation" });
}