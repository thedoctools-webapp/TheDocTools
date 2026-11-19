import { ReceiptText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import type { TipOptions } from "./engine";

export default function TipCalculatorTool() {
  return (
    <TextToolShell<TipOptions>
      config={config}
      icon={ReceiptText}
      colorClass="bg-role-productivity"
      specs={{ input: "Bill, tip, and party size", output: "Tip and per-person total" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ bill: "85", tip: "18", people: "2" }}
      actionLabel="Calculate tip"
      renderCustomInput={(options, setOptions) => (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="tip-bill">Bill Amount ($)</Label>
            <Input id="tip-bill" type="number" inputMode="decimal" min="0" value={options.bill} onChange={(event) => setOptions({ ...options, bill: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tip-percent">Tip (%)</Label>
            <Input id="tip-percent" type="number" inputMode="decimal" min="0" value={options.tip} onChange={(event) => setOptions({ ...options, tip: event.target.value })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tip-people">Split Between</Label>
            <Input id="tip-people" type="number" inputMode="numeric" min="1" step="1" value={options.people} onChange={(event) => setOptions({ ...options, people: event.target.value })} />
          </div>
        </div>
      )}
    />
  );
}