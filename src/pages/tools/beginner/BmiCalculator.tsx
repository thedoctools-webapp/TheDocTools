import { useState } from "react";
import { Activity } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const BmiCalculator = () => {
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [unit, setUnit] = useState<"metric" | "imperial">("metric");
  const [bmi, setBmi] = useState<number | null>(null);

  const calculateBMI = () => {
    const h = parseFloat(height);
    const w = parseFloat(weight);
    if (!h || !w || h <= 0 || w <= 0) return;

    let bmiValue: number;
    if (unit === "metric") {
      bmiValue = w / ((h / 100) ** 2);
    } else {
      bmiValue = (w / (h ** 2)) * 703;
    }
    setBmi(Math.round(bmiValue * 10) / 10);
  };

  const getCategory = (bmi: number) => {
    if (bmi < 18.5) return { label: "Underweight", color: "text-blue-500", bg: "bg-blue-500/10" };
    if (bmi < 25) return { label: "Normal weight", color: "text-green-500", bg: "bg-green-500/10" };
    if (bmi < 30) return { label: "Overweight", color: "text-yellow-500", bg: "bg-yellow-500/10" };
    return { label: "Obese", color: "text-red-500", bg: "bg-red-500/10" };
  };

  const reset = () => {
    setHeight("");
    setWeight("");
    setBmi(null);
  };

  return (
    <UtilityToolLayout
      title="BMI Calculator"
      description="Calculate Body Mass Index with health category"
      icon={Activity}
      colorClass="bg-green-500"
    >
      <div className="max-w-md mx-auto space-y-6">
        <div className="flex gap-2 justify-center">
          <Button variant={unit === "metric" ? "default" : "outline"} onClick={() => { setUnit("metric"); reset(); }}>
            Metric (kg/cm)
          </Button>
          <Button variant={unit === "imperial" ? "default" : "outline"} onClick={() => { setUnit("imperial"); reset(); }}>
            Imperial (lb/in)
          </Button>
        </div>

        <div className="rounded-xl border bg-card p-6 space-y-4">
          <div className="space-y-2">
            <Label>Height ({unit === "metric" ? "cm" : "inches"})</Label>
            <Input
              type="number"
              placeholder={unit === "metric" ? "e.g., 175" : "e.g., 69"}
              value={height}
              onChange={(e) => setHeight(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>Weight ({unit === "metric" ? "kg" : "lbs"})</Label>
            <Input
              type="number"
              placeholder={unit === "metric" ? "e.g., 70" : "e.g., 154"}
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
            />
          </div>
          <Button className="w-full" onClick={calculateBMI}>
            Calculate BMI
          </Button>
        </div>

        {bmi !== null && (
          <div className="rounded-xl border bg-card p-6 text-center">
            <p className="text-sm text-muted-foreground mb-2">Your BMI is</p>
            <p className="text-5xl font-bold text-foreground mb-4">{bmi}</p>
            <div className={cn("inline-block rounded-full px-4 py-2", getCategory(bmi).bg)}>
              <span className={cn("font-semibold", getCategory(bmi).color)}>
                {getCategory(bmi).label}
              </span>
            </div>
            <div className="mt-6 text-sm text-muted-foreground space-y-1">
              <p>Underweight: &lt; 18.5</p>
              <p>Normal: 18.5 – 24.9</p>
              <p>Overweight: 25 – 29.9</p>
              <p>Obese: ≥ 30</p>
            </div>
          </div>
        )}
      </div>
    </UtilityToolLayout>
  );
};

export default BmiCalculator;
