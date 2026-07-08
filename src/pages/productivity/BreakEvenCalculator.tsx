import { Hash } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
const cfg = { name: "Break-even Calculator", description: "Calculate break-even point", icon: Hash, colorClass: "bg-role-productivity", href: "/break-even-calculator", category: "Calculators",
  inputs: [
    { key: "fixed", label: "Fixed Costs ($)", type: "number" as const, defaultValue: 10000 },
    { key: "price", label: "Price Per Unit ($)", type: "number" as const, defaultValue: 50 },
    { key: "variable", label: "Variable Cost/Unit ($)", type: "number" as const, defaultValue: 20 },
  ],
  processLabel: "Calculate", outputType: "text" as const,
  process: (i: Record<string, any>) => {
    const fixed = parseFloat(i.fixed) || 0, price = parseFloat(i.price) || 0, variable = parseFloat(i.variable) || 0;
    const contribution = price - variable;
    if (contribution <= 0) return "Price must be greater than variable cost";
    const units = Math.ceil(fixed / contribution);
    const revenue = units * price;
    return `Fixed Costs: $${fixed.toLocaleString()}\nPrice/Unit: $${price}\nVariable Cost/Unit: $${variable}\nContribution Margin: $${contribution}\n\nBreak-even Units: ${units}\nBreak-even Revenue: $${revenue.toLocaleString()}`;
  },
};
export default () => <ProductivityToolPage config={cfg} />;
