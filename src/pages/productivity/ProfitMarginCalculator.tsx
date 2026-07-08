import { Hash } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
const cfg = { name: "Profit Margin Calculator", description: "Calculate profit margin percentages", icon: Hash, colorClass: "bg-role-productivity", href: "/profit-margin-calculator", category: "Calculators",
  inputs: [
    { key: "cost", label: "Cost ($)", type: "number" as const, defaultValue: 50 },
    { key: "revenue", label: "Revenue ($)", type: "number" as const, defaultValue: 100 },
  ],
  processLabel: "Calculate", outputType: "text" as const,
  process: (i: Record<string, any>) => {
    const cost = parseFloat(i.cost) || 0, rev = parseFloat(i.revenue) || 1;
    const profit = rev - cost;
    const margin = (profit / rev) * 100;
    const markup = (profit / cost) * 100;
    return `Cost: $${cost}\nRevenue: $${rev}\nProfit: $${profit.toFixed(2)}\n\nProfit Margin: ${margin.toFixed(2)}%\nMarkup: ${markup.toFixed(2)}%`;
  },
};
export default () => <ProductivityToolPage config={cfg} />;
