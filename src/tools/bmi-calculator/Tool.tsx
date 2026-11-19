import { HeartPulse } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { BmiOptions } from "./engine";

export default function BmiCalculatorTool() {
  return (
    <TextToolShell<BmiOptions>
      config={config}
      icon={HeartPulse}
      colorClass="bg-role-productivity"
      specs={{ input: "Weight and height", output: "BMI estimate" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ weightKg: "70", heightCm: "175" }}
      actionLabel="Calculate BMI"
      safetyNoticeTone="info"
      safetyNotice="BMI is a screening estimate, not a diagnosis or a substitute for professional medical advice."
      renderCustomInput={(options, setOptions) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="bmi-weight">Weight (kg)</Label>
            <Input id="bmi-weight" type="number" inputMode="decimal" min="0" value={options.weightKg} onChange={(event) => setOptions({ ...options, weightKg: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="bmi-height">Height (cm)</Label>
            <Input id="bmi-height" type="number" inputMode="decimal" min="0" value={options.heightCm} onChange={(event) => setOptions({ ...options, heightCm: event.target.value })} />
          </div>
        </div>
      )}
    />
  );
}