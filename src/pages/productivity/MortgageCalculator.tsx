import { Hash } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
const cfg = { name: "Mortgage Calculator", description: "Calculate monthly mortgage payments", icon: Hash, colorClass: "bg-role-productivity", href: "/mortgage-calculator", category: "Calculators",
  inputs: [
    { key: "price", label: "Home Price ($)", type: "number" as const, defaultValue: 350000 },
    { key: "down", label: "Down Payment (%)", type: "number" as const, defaultValue: 20 },
    { key: "rate", label: "Interest Rate (%)", type: "number" as const, defaultValue: 6.5, step: 0.1 },
    { key: "years", label: "Loan Term (years)", type: "number" as const, defaultValue: 30 },
  ],
  processLabel: "Calculate", outputType: "text" as const,
  process: (i: Record<string, any>) => {
    const price = parseFloat(i.price) || 0, downPct = parseFloat(i.down) || 0;
    const downAmt = price * downPct / 100, loan = price - downAmt;
    const r = (parseFloat(i.rate) || 0) / 1200, n = (parseInt(i.years) || 30) * 12;
    const monthly = r > 0 ? loan * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1) : loan / n;
    const total = monthly * n;
    return `Home Price: $${price.toLocaleString()}\nDown Payment: $${downAmt.toLocaleString()} (${downPct}%)\nLoan Amount: $${loan.toLocaleString()}\n\nMonthly Payment: $${monthly.toFixed(2)}\nTotal Paid: $${total.toFixed(2)}\nTotal Interest: $${(total - loan).toFixed(2)}`;
  },
};
export default () => <ProductivityToolPage config={cfg} />;
