import { Fuel } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { FuelCostOptions } from "./engine";

export default function FuelCostCalculatorTool() {
  return <TextToolShell<FuelCostOptions> config={config} icon={Fuel} colorClass="bg-role-productivity" specs={{ input: "Trip distance, vehicle efficiency, and fuel price", output: "Fuel quantity and trip cost estimate" }} loadEngine={() => import("./engine")} defaultOptions={{ distance: "300", mpg: "25", price: "3.5" }} actionLabel="Calculate fuel cost" renderCustomInput={(o, set) => <div className="grid gap-4 sm:grid-cols-3">{([["distance", "Distance (miles)"], ["mpg", "Fuel Efficiency (MPG)"], ["price", "Fuel Price ($/gallon)"]] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label htmlFor={`fuel-${key}`}>{label}</Label><Input id={`fuel-${key}`} type="number" inputMode="decimal" min="0" step="any" value={o[key]} onChange={(e) => set({ ...o, [key]: e.target.value })} /></div>)}</div>} />;
}