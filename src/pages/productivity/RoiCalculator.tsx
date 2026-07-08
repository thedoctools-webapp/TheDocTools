import { Hash } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
const cfg = { name: "ROI Calculator", description: "Calculate Return on Investment", icon: Hash, colorClass: "bg-role-productivity", href: "/roi-calculator", category: "Calculators",
  inputs: [
    { key: "investment", label: "Initial Investment ($)", type: "number" as const, defaultValue: 10000 },
    { key: "returns", label: "Final Value ($)", type: "number" as const, defaultValue: 15000 },
  ],
  processLabel: "Calculate", outputType: "text" as const,
  process: (i: Record<string, any>) => {
    const inv = parseFloat(i.investment) || 1, ret = parseFloat(i.returns) || 0;
    const roi = ((ret - inv) / inv) * 100;
    const profit = ret - inv;
    return `Investment: $${inv.toLocaleString()}\nFinal Value: $${ret.toLocaleString()}\n\nProfit/Loss: $${profit.toLocaleString()}\nROI: ${roi.toFixed(2)}%`;
  },
};
export default () => <ProductivityToolPage config={cfg} />;
