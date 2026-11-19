import { TrendingUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { CompoundOptions } from "./engine";

const fields = [["principal", "Principal ($)"], ["rate", "Annual Rate (%)"], ["years", "Years"]] as const;

export default function CompoundInterestCalculatorTool() {
  return <TextToolShell<CompoundOptions> config={config} icon={TrendingUp} colorClass="bg-role-productivity" specs={{ input: "Principal, rate, years, frequency", output: "Final amount and interest" }} loadEngine={() => import("./engine")} defaultOptions={{ principal: "10000", rate: "5", years: "10", compound: "12" }} actionLabel="Calculate interest" renderCustomInput={(o, set) => <div className="grid gap-4 sm:grid-cols-2">{fields.map(([key, label]) => <div className="space-y-2" key={key}><Label htmlFor={`ci-${key}`}>{label}</Label><Input id={`ci-${key}`} type="number" inputMode="decimal" min="0" step="any" value={o[key]} onChange={(e) => set({ ...o, [key]: e.target.value })} /></div>)}<div className="space-y-2"><Label htmlFor="ci-compound">Compound Per Year</Label><select id="ci-compound" className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground" value={o.compound} onChange={(e) => set({ ...o, compound: e.target.value })}><option value="12">Monthly</option><option value="4">Quarterly</option><option value="1">Annually</option><option value="365">Daily</option></select></div></div>} safetyNotice="Assumes a fixed rate with no extra deposits, taxes, or fees." safetyNoticeTone="info" />;
}
