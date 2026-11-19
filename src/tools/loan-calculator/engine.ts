import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export const MAX_LOAN_TERM_YEARS = 100;

export interface LoanOptions {
  principal: string;
  annualRate: string;
  years: string;
}

function parseValue(value: string, label: string): number {
  if (!value.trim()) throw new InvalidTextInput(`Enter the ${label}.`);
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new InvalidTextInput(`Enter a valid ${label}.`);
  return parsed;
}

export function calculateLoan(options: LoanOptions): string {
  const principal = parseValue(options.principal, "loan amount");
  const annualRate = parseValue(options.annualRate, "annual interest rate");
  const years = parseValue(options.years, "loan term in years");
  if (principal <= 0) throw new InvalidTextInput("Loan amount must be greater than zero.");
  if (annualRate < 0) throw new InvalidTextInput("Annual interest rate cannot be negative.");
  if (years <= 0 || years > MAX_LOAN_TERM_YEARS) {
    throw new InvalidTextInput(`Loan term must be greater than 0 and no more than ${MAX_LOAN_TERM_YEARS} years.`);
  }

  const monthlyRate = annualRate / 100 / 12;
  const payments = years * 12;
  if (!Number.isInteger(payments)) throw new InvalidTextInput("Loan term must resolve to a whole number of months.");

  if (monthlyRate === 0) {
    const monthlyPayment = principal / payments;
    if (!Number.isFinite(monthlyPayment)) throw new InvalidTextInput("These values are outside the supported calculation range.");
    return `Monthly Payment: $${monthlyPayment.toFixed(2)}\nTotal: $${principal.toFixed(2)}`;
  }

  // Algebraically equivalent to the standard amortization formula, avoiding
  // overflow from raising (1 + monthlyRate) to a large payment count.
  const discountFactor = Math.pow(1 + monthlyRate, -payments);
  const monthlyPayment = principal * monthlyRate / (1 - discountFactor);
  const totalPayment = monthlyPayment * payments;
  const totalInterest = totalPayment - principal;
  const interestPrincipalRatio = totalInterest / principal * 100;
  if (![monthlyPayment, totalPayment, totalInterest, interestPrincipalRatio].every(Number.isFinite)) {
    throw new InvalidTextInput("These values are outside the supported calculation range.");
  }

  return `Monthly Payment: $${monthlyPayment.toFixed(2)}\nTotal Payment: $${totalPayment.toFixed(2)}\nTotal Interest: $${totalInterest.toFixed(2)}\nInterest/Principal Ratio: ${interestPrincipalRatio.toFixed(1)}%`;
}

export function run(_input: string, options: LoanOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateLoan(options), ctx, {
    working: "Calculating loan payments",
    done: "Loan estimate ready",
    failed: "Loan calculation",
  });
}