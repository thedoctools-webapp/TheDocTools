import { Calculator } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { EmiOptions } from "./engine";

export default function EmiCalculatorTool() {
  return <TextToolShell<EmiOptions> config={config} icon={Calculator} colorClass="bg-role-productivity" specs={{ input: "Loan amount, annual rate, and months", output: "EMI and repayment summary" }} loadEngine={() => import("./engine")} defaultOptions={{ amount: "100000", rate: "8", tenure: "60" }} actionLabel="Calculate EMI" renderCustomInput={(o, set) => <div className="grid gap-4 sm:grid-cols-3">{([["amount", "Loan Amount ($)"], ["rate", "Annual Interest (%)"], ["tenure", "Tenure (months)"]] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label htmlFor={`emi-${key}`}>{label}</Label><Input id={`emi-${key}`} type="number" inputMode="decimal" min="0" step={key === "rate" ? "0.1" : "any"} value={o[key]} onChange={(e) => set({ ...o, [key]: e.target.value })} /></div>)}</div>} />;
}