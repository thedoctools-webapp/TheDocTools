import { ChartNoAxesCombined } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { RoiOptions } from "./engine";

export default function RoiCalculatorTool() {
  return <TextToolShell<RoiOptions> config={config} icon={ChartNoAxesCombined} colorClass="bg-role-productivity" specs={{ input: "Initial investment and final value", output: "Profit or loss and ROI" }} loadEngine={() => import("./engine")} defaultOptions={{ investment: "10000", returns: "15000" }} actionLabel="Calculate ROI" renderCustomInput={(o, set) => <div className="grid gap-4 sm:grid-cols-2">{([["investment", "Initial Investment ($)"], ["returns", "Final Value ($)"]] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label htmlFor={`roi-${key}`}>{label}</Label><Input id={`roi-${key}`} type="number" inputMode="decimal" min="0" step="any" value={o[key]} onChange={(e) => set({ ...o, [key]: e.target.value })} /></div>)}</div>} safetyNotice="Simple ROI excludes timing, taxes, and fees." safetyNoticeTone="info" />;
}