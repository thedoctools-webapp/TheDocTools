import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface TipOptions {
  bill: string;
  tip: string;
  people: string;
}

function parseValue(value: string, label: string): number {
  if (!value.trim()) throw new InvalidTextInput(`Enter the ${label}.`);
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new InvalidTextInput(`Enter a valid ${label}.`);
  return parsed;
}

export function calculateTip(options: TipOptions): string {
  const bill = parseValue(options.bill, "bill amount");
  const tipPercent = parseValue(options.tip, "tip percentage");
  const people = parseValue(options.people, "number of people");
  if (bill < 0) throw new InvalidTextInput("Bill amount cannot be negative.");
  if (tipPercent < 0) throw new InvalidTextInput("Tip percentage cannot be negative.");
  if (!Number.isInteger(people) || people < 1) {
    throw new InvalidTextInput("Enter a whole number of people, at least 1.");
  }

  const tipAmount = bill * tipPercent / 100;
  const total = bill + tipAmount;
  const perPerson = total / people;
  if (![tipAmount, total, perPerson].every(Number.isFinite)) {
    throw new InvalidTextInput("These values are outside the supported calculation range.");
  }

  return `Bill: $${bill.toFixed(2)}\nTip (${tipPercent}%): $${tipAmount.toFixed(2)}\nTotal: $${total.toFixed(2)}\nPer person: $${perPerson.toFixed(2)}`;
}

export function run(_input: string, options: TipOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateTip(options), ctx, {
    working: "Calculating tip",
    done: "Tip ready",
    failed: "Tip calculation",
  });
}