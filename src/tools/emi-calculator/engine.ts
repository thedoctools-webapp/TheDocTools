import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface EmiOptions { amount: string; rate: string; tenure: string }

function number(value: string, label: string): number {
  if (!value.trim() || !Number.isFinite(Number(value))) throw new InvalidTextInput(`Enter a valid ${label}.`);
  return Number(value);
}

export function calculateEmi(options: EmiOptions): string {
  const principal = number(options.amount, "loan amount");
  const annualRate = number(options.rate, "annual interest rate");
  const months = number(options.tenure, "tenure in months");
  if (principal <= 0) throw new InvalidTextInput("Loan amount must be greater than zero.");
  if (annualRate < 0) throw new InvalidTextInput("Annual interest rate cannot be negative.");
  if (!Number.isInteger(months) || months < 1 || months > 1200) throw new InvalidTextInput("Tenure must be a whole number from 1 to 1,200 months.");
  const monthlyRate = annualRate / 1200;
  const factor = Math.pow(1 + monthlyRate, months);
  const monthlyPayment = monthlyRate === 0 ? principal / months : principal * monthlyRate * factor / (factor - 1);
  const total = monthlyPayment * months;
  if (![monthlyPayment, total].every(Number.isFinite)) throw new InvalidTextInput("These values are outside the supported calculation range.");
  return monthlyRate === 0
    ? `EMI: $${monthlyPayment.toFixed(2)}\nTotal: $${principal.toFixed(2)}`
    : `Monthly EMI: $${monthlyPayment.toFixed(2)}\nTotal Payment: $${total.toFixed(2)}\nTotal Interest: $${(total - principal).toFixed(2)}`;
}

export function run(_input: string, options: EmiOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateEmi(options), ctx, { working: "Calculating monthly EMI", done: "EMI estimate ready", failed: "EMI calculation" });
}