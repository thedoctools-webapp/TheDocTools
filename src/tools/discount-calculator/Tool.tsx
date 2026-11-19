import { BadgePercent } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { DiscountOptions } from "./engine";

export default function DiscountCalculatorTool() {
  return (
    <TextToolShell<DiscountOptions>
      config={config}
      icon={BadgePercent}
      colorClass="bg-role-productivity"
      specs={{ input: "Price and discount", output: "Savings and final price" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ price: "99.99", discount: "25" }}
      actionLabel="Calculate discount"
      renderCustomInput={(options, setOptions) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="discount-price">Original Price ($)</Label>
            <Input id="discount-price" type="number" inputMode="decimal" min="0" value={options.price} onChange={(event) => setOptions({ ...options, price: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="discount-percent">Discount (%)</Label>
            <Input id="discount-percent" type="number" inputMode="decimal" min="0" max="100" value={options.discount} onChange={(event) => setOptions({ ...options, discount: event.target.value })} />
          </div>
        </div>
      )}
    />
  );
}