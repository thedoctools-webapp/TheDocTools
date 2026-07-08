import { Hash } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
const cfg = { name: "EMI Calculator", description: "Calculate EMI for loans", icon: Hash, colorClass: "bg-role-productivity", href: "/emi-calculator", category: "Calculators",
  inputs: [
    { key: "amount", label: "Loan Amount ($)", type: "number" as const, defaultValue: 100000 },
    { key: "rate", label: "Annual Interest (%)", type: "number" as const, defaultValue: 8, step: 0.1 },
    { key: "tenure", label: "Tenure (months)", type: "number" as const, defaultValue: 60 },
  ],
  processLabel: "Calculate", outputType: "text" as const,
  process: (i: Record<string, any>) => {
    const p = parseFloat(i.amount) || 0, r = (parseFloat(i.rate) || 0) / 1200, n = parseInt(i.tenure) || 1;
    if (r === 0) return `EMI: $${(p / n).toFixed(2)}\nTotal: $${p.toFixed(2)}`;
    const emi = p * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
    const total = emi * n;
    return `Monthly EMI: $${emi.toFixed(2)}\nTotal Payment: $${total.toFixed(2)}\nTotal Interest: $${(total - p).toFixed(2)}`;
  },
};
export default () => <ProductivityToolPage config={cfg} />;
