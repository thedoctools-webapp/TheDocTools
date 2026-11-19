import { ReceiptText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { SalesTaxOptions } from "./engine";

export default function SalesTaxCalculatorTool() {
  return <TextToolShell<SalesTaxOptions> config={config} icon={ReceiptText} colorClass="bg-role-productivity" specs={{ input: "Subtotal and tax rate", output: "Tax amount and total" }} loadEngine={() => import("./engine")} defaultOptions={{ amount: "100", rate: "8.25" }} actionLabel="Calculate sales tax" renderCustomInput={(o, set) => <div className="grid gap-4 sm:grid-cols-2">{([["amount", "Amount ($)"], ["rate", "Tax Rate (%)"]] as const).map(([key, label]) => <div className="space-y-2" key={key}><Label htmlFor={`sales-tax-${key}`}>{label}</Label><Input id={`sales-tax-${key}`} type="number" inputMode="decimal" min="0" step={key === "rate" ? "0.01" : "any"} value={o[key]} onChange={(e) => set({ ...o, [key]: e.target.value })} /></div>)}</div>} safetyNotice="Enter the rate that applies to your transaction; tax rates vary by location." safetyNoticeTone="info" />;
}