import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface FuelCostOptions { distance: string; mpg: string; price: string }

function number(value: string, label: string): number {
  if (!value.trim() || !Number.isFinite(Number(value))) throw new InvalidTextInput(`Enter a valid ${label}.`);
  return Number(value);
}

export function calculateFuelCost(options: FuelCostOptions): string {
  const distance = number(options.distance, "distance");
  const mpg = number(options.mpg, "fuel efficiency");
  const price = number(options.price, "fuel price");
  if (distance <= 0) throw new InvalidTextInput("Distance must be greater than zero.");
  if (mpg <= 0) throw new InvalidTextInput("Fuel efficiency must be greater than zero.");
  if (price < 0) throw new InvalidTextInput("Fuel price cannot be negative.");
  const gallons = distance / mpg;
  const cost = gallons * price;
  const perMile = cost / distance;
  if (![gallons, cost, perMile].every(Number.isFinite)) throw new InvalidTextInput("These values are outside the supported calculation range.");
  return `Distance: ${distance} miles\nEfficiency: ${mpg} MPG\nFuel Price: $${price}/gal\n\nFuel Needed: ${gallons.toFixed(1)} gallons\nTotal Cost: $${cost.toFixed(2)}\nCost per Mile: $${perMile.toFixed(3)}`;
}

export function run(_input: string, options: FuelCostOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateFuelCost(options), ctx, { working: "Estimating trip fuel cost", done: "Fuel estimate ready", failed: "Fuel cost calculation" });
}