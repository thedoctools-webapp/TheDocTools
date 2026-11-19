import { House } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { MortgageOptions } from "./engine";

export default function MortgageCalculatorTool() {
  return <TextToolShell<MortgageOptions> config={config} icon={House} colorClass="bg-role-productivity" specs={{ input: "Home price, down payment, rate, and term", output: "Monthly mortgage estimate" }} loadEngine={() => import("./engine")} defaultOptions={{ price: "350000", down: "20", rate: "6.5", years: "30" }} actionLabel="Calculate mortgage" renderCustomInput={(o, set) => <div className="grid gap-4 sm:grid-cols-2">{([["price", "Home Price ($)"], ["down", "Down Payment (%)"], ["rate", "Interest Rate (%)"], ["years", "Loan Term (years)"]] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label htmlFor={`mortgage-${key}`}>{label}</Label><Input id={`mortgage-${key}`} type="number" inputMode="decimal" min="0" step={key === "rate" ? "0.1" : "any"} value={o[key]} onChange={(e) => set({ ...o, [key]: e.target.value })} /></div>)}</div>} safetyNotice="Estimate covers principal and interest only. Taxes, insurance, fees, and lender terms are not included." safetyNoticeTone="info" />;
}