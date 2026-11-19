import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface DiscountOptions {
  price: string;
  discount: string;
}

function parseValue(value: string, label: string): number {
  if (!value.trim()) throw new InvalidTextInput(`Enter the ${label}.`);
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new InvalidTextInput(`Enter a valid ${label}.`);
  return parsed;
}

export function calculateDiscount(options: DiscountOptions): string {
  const price = parseValue(options.price, "original price");
  const discount = parseValue(options.discount, "discount percentage");
  if (price < 0) throw new InvalidTextInput("Original price cannot be negative.");
  if (discount < 0 || discount > 100) {
    throw new InvalidTextInput("Discount percentage must be between 0 and 100.");
  }
  const saved = price * discount / 100;
  const finalPrice = price - saved;
  if (!Number.isFinite(saved) || !Number.isFinite(finalPrice)) {
    throw new InvalidTextInput("These values are outside the supported calculation range.");
  }

  return `Original Price: $${price.toFixed(2)}\nDiscount: ${discount}% (-$${saved.toFixed(2)})\nFinal Price: $${finalPrice.toFixed(2)}`;
}

export function run(_input: string, options: DiscountOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateDiscount(options), ctx, {
    working: "Calculating discount",
    done: "Discount ready",
    failed: "Discount calculation",
  });
}