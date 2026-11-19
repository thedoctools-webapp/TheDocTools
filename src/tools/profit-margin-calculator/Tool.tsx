import { Percent } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { MarginOptions } from "./engine";

export default function ProfitMarginCalculatorTool() {
  return <TextToolShell<MarginOptions> config={config} icon={Percent} colorClass="bg-role-productivity" specs={{ input: "Cost and revenue", output: "Profit, margin and markup" }} loadEngine={() => import("./engine")} defaultOptions={{ cost: "50", revenue: "100" }} actionLabel="Calculate margin" renderCustomInput={(o, set) => <div className="grid gap-4 sm:grid-cols-2">{([["cost", "Cost ($)"], ["revenue", "Revenue ($)"]] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label htmlFor={`pm-${key}`}>{label}</Label><Input id={`pm-${key}`} type="number" inputMode="decimal" min="0" step="any" value={o[key]} onChange={(e) => set({ ...o, [key]: e.target.value })} /></div>)}</div>} />;
}
