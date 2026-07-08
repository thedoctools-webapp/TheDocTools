import { Hash } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
const cfg = { name: "Sales Tax Calculator", description: "Calculate sales tax and total", icon: Hash, colorClass: "bg-role-productivity", href: "/sales-tax-calculator", category: "Calculators",
  inputs: [
    { key: "amount", label: "Amount ($)", type: "number" as const, defaultValue: 100 },
    { key: "rate", label: "Tax Rate (%)", type: "number" as const, defaultValue: 8.25, step: 0.01 },
  ],
  processLabel: "Calculate", outputType: "text" as const,
  process: (i: Record<string, any>) => {
    const amt = parseFloat(i.amount) || 0, rate = parseFloat(i.rate) || 0;
    const tax = amt * rate / 100;
    return `Subtotal: $${amt.toFixed(2)}\nTax Rate: ${rate}%\nTax Amount: $${tax.toFixed(2)}\nTotal: $${(amt + tax).toFixed(2)}`;
  },
};
export default () => <ProductivityToolPage config={cfg} />;
