import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

/** The rate is typed by the user: the tool is local-only and must never ship rates of its own. */
export interface CurrencyOptions { amount: number; from: string; to: string; rate: number }
export const DEFAULT_CURRENCY_OPTIONS: CurrencyOptions = { amount: 100, from: "USD", to: "EUR", rate: Number.NaN };

/** Usual decimals for a currency (2 for EUR, 0 for JPY, 3 for KWD); 2 when the code is unknown. */
export function currencyDecimals(code: string): number {
  try { return new Intl.NumberFormat("en-US", { style: "currency", currency: code }).resolvedOptions().maximumFractionDigits ?? 2; } catch { return 2; }
}

function fixed(value: number, decimals: number): string {
  const scale = 10 ** decimals;
  return (Math.round(value * scale * (1 + Number.EPSILON)) / scale).toFixed(decimals);
}

export function convertCurrency(options: CurrencyOptions): string {
  const from = options.from.trim().toUpperCase(), to = options.to.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(from) || !/^[A-Z]{3}$/.test(to)) throw new InvalidTextInput("Currency codes are three letters, for example USD, EUR or PKR.");
  if (from === to) throw new InvalidTextInput("Choose two different currencies.");
  if (!Number.isFinite(options.amount) || options.amount < 0) throw new InvalidTextInput("Amount must be a number of 0 or more.");
  if (!Number.isFinite(options.rate) || options.rate <= 0) throw new InvalidTextInput(`Type the exchange rate: how many ${to} you get for 1 ${from}. This tool does not fetch live rates.`);
  const result = options.amount * options.rate;
  return [
    `${fixed(options.amount, currencyDecimals(from))} ${from} = ${fixed(result, currencyDecimals(to))} ${to}`,
    "",
    `Rate used: 1 ${from} = ${options.rate} ${to}`,
    `Reverse rate: 1 ${to} = ${Number((1 / options.rate).toPrecision(8))} ${from}`,
    "",
    "The rate is the one you typed. It is not a live market rate, and banks and cards usually add a fee.",
  ].join("\n");
}

export function run(_input: string, options: CurrencyOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform("", () => convertCurrency({ ...DEFAULT_CURRENCY_OPTIONS, ...options }), ctx, { working: "Converting", done: "Conversion ready", failed: "Currency conversion" });
}
