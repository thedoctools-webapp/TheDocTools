import type { EngineContext, EngineResult } from "../types";
import { InvalidTextInput, runTextTransform } from "../shared/textTransform";

export interface BmiOptions {
  weightKg: string;
  heightCm: string;
}

function readPositive(value: string, label: string): number {
  if (!value.trim()) throw new InvalidTextInput(`Enter your ${label}.`);
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) {
    throw new InvalidTextInput(`Enter a valid ${label} greater than zero.`);
  }
  return number;
}

export function calculateBmi(options: BmiOptions): string {
  const weight = readPositive(options.weightKg, "weight in kilograms");
  const heightCm = readPositive(options.heightCm, "height in centimeters");
  const heightM = heightCm / 100;
  const bmi = weight / (heightM * heightM);
  if (!Number.isFinite(bmi)) throw new InvalidTextInput("These values are outside the supported range.");

  let category = "Normal weight";
  if (bmi < 18.5) category = "Underweight";
  else if (bmi >= 25 && bmi < 30) category = "Overweight";
  else if (bmi >= 30) category = "Obese";

  return [
    `BMI: ${bmi.toFixed(1)}`,
    `Category: ${category}`,
    "",
    "Healthy range: 18.5 - 24.9",
    `Your weight: ${weight} kg`,
    `Your height: ${heightCm} cm`,
  ].join("\n");
}

export function run(_input: string, options: BmiOptions, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(JSON.stringify(options), () => calculateBmi(options), ctx, {
    working: "Calculating BMI",
    done: "BMI ready",
    failed: "BMI calculation",
  });
}