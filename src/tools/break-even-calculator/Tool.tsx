import { Scale } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { BreakEvenOptions } from "./engine";

export default function BreakEvenCalculatorTool() {
  return <TextToolShell<BreakEvenOptions> config={config} icon={Scale} colorClass="bg-role-productivity" specs={{ input: "Fixed costs and per-unit costs", output: "Break-even units and revenue" }} loadEngine={() => import("./engine")} defaultOptions={{ fixed: "10000", price: "50", variable: "20" }} actionLabel="Calculate break-even" renderCustomInput={(o, set) => <div className="grid gap-4 sm:grid-cols-3">{([["fixed", "Fixed Costs ($)"], ["price", "Price Per Unit ($)"], ["variable", "Variable Cost Per Unit ($)"]] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label htmlFor={`break-even-${key}`}>{label}</Label><Input id={`break-even-${key}`} type="number" inputMode="decimal" min="0" step="any" value={o[key]} onChange={(e) => set({ ...o, [key]: e.target.value })} /></div>)}</div>} />;
}