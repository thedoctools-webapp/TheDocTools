import { Hash } from "lucide-react";
import ProductivityToolPage from "@/components/ProductivityToolPage";
const cfg = { name: "Fuel Cost Calculator", description: "Estimate fuel cost for a trip", icon: Hash, colorClass: "bg-role-productivity", href: "/fuel-cost-calculator", category: "Calculators",
  inputs: [
    { key: "distance", label: "Distance (miles)", type: "number" as const, defaultValue: 300 },
    { key: "mpg", label: "Fuel Efficiency (MPG)", type: "number" as const, defaultValue: 25 },
    { key: "price", label: "Fuel Price ($/gallon)", type: "number" as const, defaultValue: 3.5, step: 0.01 },
  ],
  processLabel: "Calculate", outputType: "text" as const,
  process: (i: Record<string, any>) => {
    const dist = parseFloat(i.distance) || 0, mpg = parseFloat(i.mpg) || 1, price = parseFloat(i.price) || 0;
    const gallons = dist / mpg;
    const cost = gallons * price;
    return `Distance: ${dist} miles\nEfficiency: ${mpg} MPG\nFuel Price: $${price}/gal\n\nFuel Needed: ${gallons.toFixed(1)} gallons\nTotal Cost: $${cost.toFixed(2)}\nCost per Mile: $${(cost / dist).toFixed(3)}`;
  },
};
export default () => <ProductivityToolPage config={cfg} />;
