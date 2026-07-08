import { Hash } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
const cfg = { name: "Compound Interest Calculator", description: "Calculate compound interest over time", icon: Hash, colorClass: "bg-role-productivity", href: "/compound-interest-calculator", category: "Calculators",
  inputs: [
    { key: "principal", label: "Principal ($)", type: "number" as const, defaultValue: 10000 },
    { key: "rate", label: "Annual Rate (%)", type: "number" as const, defaultValue: 5, step: 0.1 },
    { key: "years", label: "Years", type: "number" as const, defaultValue: 10 },
    { key: "compound", label: "Compound Per Year", type: "select" as const, defaultValue: "12", options: [{ label: "Monthly", value: "12" }, { label: "Quarterly", value: "4" }, { label: "Annually", value: "1" }] },
  ],
  processLabel: "Calculate", outputType: "text" as const,
  process: (i: Record<string, any>) => {
    const p = parseFloat(i.principal) || 0, r = (parseFloat(i.rate) || 0) / 100, t = parseFloat(i.years) || 0, n = parseInt(i.compound) || 12;
    const total = p * Math.pow(1 + r / n, n * t);
    const interest = total - p;
    return `Principal: $${p.toLocaleString()}\nRate: ${(r * 100).toFixed(1)}%\nPeriod: ${t} years\nCompound: ${n}x/year\n\nFinal Amount: $${total.toFixed(2)}\nInterest Earned: $${interest.toFixed(2)}\nTotal Growth: ${((total / p - 1) * 100).toFixed(1)}%`;
  },
};
export default () => <ProductivityToolPage config={cfg} />;
