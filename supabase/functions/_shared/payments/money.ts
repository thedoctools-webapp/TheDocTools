// Phase 8 | Money arithmetic. Integer minor units only, never floats.
//
// Every amount that crosses this system is a `bigint` count of the currency's
// minor unit (cents, pence, yen). Rates are the only decimal values and they
// are applied through integer math with explicit rounding.

export interface Money {
  amountMinor: bigint;
  currency: string;
}

/** Currencies whose minor unit exponent is not 2. */
const EXPONENTS: Record<string, number> = {
  BIF: 0, CLP: 0, DJF: 0, GNF: 0, ISK: 0, JPY: 0, KMF: 0, KRW: 0, PYG: 0,
  RWF: 0, UGX: 0, UYI: 0, VND: 0, VUV: 0, XAF: 0, XOF: 0, XPF: 0,
  BHD: 3, IQD: 3, JOD: 3, KWD: 3, LYD: 3, OMR: 3, TND: 3,
  CLF: 4,
};

const ISO_RE = /^[A-Z]{3}$/;

export function assertCurrency(currency: string): string {
  const c = currency?.toUpperCase?.() ?? "";
  if (!ISO_RE.test(c)) throw new Error(`invalid_currency:${currency}`);
  return c;
}

export function minorUnitExponent(currency: string): number {
  return EXPONENTS[assertCurrency(currency)] ?? 2;
}

export function money(amountMinor: bigint | number | string, currency: string): Money {
  const v = typeof amountMinor === "bigint" ? amountMinor : BigInt(String(amountMinor));
  return { amountMinor: v, currency: assertCurrency(currency) };
}

function sameCurrency(a: Money, b: Money): string {
  if (a.currency !== b.currency) throw new Error(`currency_mismatch:${a.currency}!=${b.currency}`);
  return a.currency;
}

export const add = (a: Money, b: Money): Money => ({ amountMinor: a.amountMinor + b.amountMinor, currency: sameCurrency(a, b) });
export const subtract = (a: Money, b: Money): Money => ({ amountMinor: a.amountMinor - b.amountMinor, currency: sameCurrency(a, b) });
export const isZero = (a: Money): boolean => a.amountMinor === 0n;
export const isNegative = (a: Money): boolean => a.amountMinor < 0n;
export const gte = (a: Money, b: Money): boolean => (sameCurrency(a, b), a.amountMinor >= b.amountMinor);

export type Rounding = "half_up" | "half_even" | "down" | "up";

/**
 * Multiply a minor-unit amount by basis points using integer math.
 * 290 bps of 10_000 minor units = 290.
 */
export function applyBasisPoints(
  amountMinor: bigint,
  bps: number,
  rounding: Rounding = "half_up",
): bigint {
  if (!Number.isInteger(bps)) throw new Error(`bps_must_be_integer:${bps}`);
  return divideRounded(amountMinor * BigInt(bps), 10_000n, rounding);
}

export function divideRounded(numerator: bigint, denominator: bigint, rounding: Rounding = "half_up"): bigint {
  if (denominator === 0n) throw new Error("division_by_zero");
  const neg = (numerator < 0n) !== (denominator < 0n);
  const n = numerator < 0n ? -numerator : numerator;
  const d = denominator < 0n ? -denominator : denominator;
  const q = n / d;
  const r = n % d;
  let out = q;
  if (r !== 0n) {
    const twice = r * 2n;
    switch (rounding) {
      case "down": break;
      case "up": out = q + 1n; break;
      case "half_even":
        if (twice > d || (twice === d && q % 2n === 1n)) out = q + 1n;
        break;
      default:
        if (twice >= d) out = q + 1n;
    }
  }
  return neg ? -out : out;
}

/**
 * Convert between currencies. `rate` is a decimal string to avoid binary
 * float drift; it is scaled to integer math at 10 decimal places.
 */
export function convert(source: Money, targetCurrency: string, rate: string, rounding: Rounding = "half_up"): Money {
  const target = assertCurrency(targetCurrency);
  const scaled = decimalToScaled(rate, 10);
  const srcExp = minorUnitExponent(source.currency);
  const dstExp = minorUnitExponent(target);
  let n = source.amountMinor * scaled;
  let d = 10n ** 10n;
  if (dstExp > srcExp) n *= 10n ** BigInt(dstExp - srcExp);
  if (srcExp > dstExp) d *= 10n ** BigInt(srcExp - dstExp);
  return { amountMinor: divideRounded(n, d, rounding), currency: target };
}

export function decimalToScaled(value: string, scale: number): bigint {
  if (!/^-?\d+(\.\d+)?$/.test(value)) throw new Error(`invalid_decimal:${value}`);
  const neg = value.startsWith("-");
  const [intPart, fracRaw = ""] = (neg ? value.slice(1) : value).split(".");
  const frac = (fracRaw + "0".repeat(scale)).slice(0, scale);
  const out = BigInt(intPart + frac);
  return neg ? -out : out;
}

/** Split an amount across n recipients with no lost or invented units. */
export function allocate(amountMinor: bigint, weights: number[]): bigint[] {
  if (weights.length === 0) throw new Error("allocate_requires_weights");
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) throw new Error("allocate_weights_must_be_positive");
  const out = weights.map((w) => divideRounded(amountMinor * BigInt(w), BigInt(total), "down"));
  let remainder = amountMinor - out.reduce((a, b) => a + b, 0n);
  let i = 0;
  const step = remainder < 0n ? -1n : 1n;
  while (remainder !== 0n) {
    out[i % out.length] += step;
    remainder -= step;
    i++;
  }
  return out;
}

export interface FeeBreakdown {
  grossMinor: bigint;
  percentageFeeMinor: bigint;
  fixedFeeMinor: bigint;
  conversionFeeMinor: bigint;
  taxOnFeesMinor: bigint;
  totalFeeMinor: bigint;
  taxMinor: bigint;
  netMinor: bigint;
  currency: string;
}

/**
 * Gross - provider fees - taxes = net settlement.
 * All inputs and outputs are integer minor units.
 */
export function computeSettlement(input: {
  grossMinor: bigint;
  currency: string;
  feeBps?: number;
  fixedFeeMinor?: bigint;
  conversionBps?: number;
  feeTaxBps?: number;
  taxMinor?: bigint;
}): FeeBreakdown {
  const currency = assertCurrency(input.currency);
  const percentageFeeMinor = input.feeBps ? applyBasisPoints(input.grossMinor, input.feeBps) : 0n;
  const fixedFeeMinor = input.fixedFeeMinor ?? 0n;
  const conversionFeeMinor = input.conversionBps ? applyBasisPoints(input.grossMinor, input.conversionBps) : 0n;
  const feeSubtotal = percentageFeeMinor + fixedFeeMinor + conversionFeeMinor;
  const taxOnFeesMinor = input.feeTaxBps ? applyBasisPoints(feeSubtotal, input.feeTaxBps) : 0n;
  const totalFeeMinor = feeSubtotal + taxOnFeesMinor;
  const taxMinor = input.taxMinor ?? 0n;
  return {
    grossMinor: input.grossMinor,
    percentageFeeMinor,
    fixedFeeMinor,
    conversionFeeMinor,
    taxOnFeesMinor,
    totalFeeMinor,
    taxMinor,
    netMinor: input.grossMinor - totalFeeMinor - taxMinor,
    currency,
  };
}

/** Display helper. Never used for arithmetic. */
export function formatMoney(amountMinor: bigint, currency: string, locale = "en-US"): string {
  const exp = minorUnitExponent(currency);
  const neg = amountMinor < 0n;
  const abs = neg ? -amountMinor : amountMinor;
  const divisor = 10n ** BigInt(exp);
  const whole = abs / divisor;
  const frac = (abs % divisor).toString().padStart(exp, "0");
  const num = exp === 0 ? whole.toString() : `${whole}.${frac}`;
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: exp })
      .format(Number(num)) as string;
  } catch {
    return `${neg ? "-" : ""}${num} ${currency}`;
  }
}
