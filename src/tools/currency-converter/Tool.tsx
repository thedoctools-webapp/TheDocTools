import { Repeat } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_CURRENCY_OPTIONS, type CurrencyOptions } from "./engine";

const toNumber = (value: string) => (value === "" ? Number.NaN : Number(value));
const shown = (value: number) => (Number.isFinite(value) ? value : "");

export default function CurrencyConverterTool() {
  return (
    <TextToolShell<CurrencyOptions>
      config={config}
      icon={Repeat}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_CURRENCY_OPTIONS}
      actionLabel="Convert currency"
      safetyNotice="This tool does not fetch live exchange rates. Type the rate from your bank, card or exchange."
      safetyNoticeTone="info"
      renderCustomInput={(options, setOptions) => (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="currency-amount">Amount</Label>
            <Input id="currency-amount" type="number" inputMode="decimal" min={0} step="any" className="h-11" value={shown(options.amount)} onChange={(event) => setOptions({ ...options, amount: toNumber(event.target.value) })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="currency-rate">Exchange rate (1 {options.from.trim().toUpperCase() || "from"} in {options.to.trim().toUpperCase() || "to"})</Label>
            <Input id="currency-rate" type="number" inputMode="decimal" min={0} step="any" className="h-11" placeholder="0.92" value={shown(options.rate)} onChange={(event) => setOptions({ ...options, rate: toNumber(event.target.value) })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="currency-from">From currency code</Label>
            <Input id="currency-from" className="h-11 font-mono uppercase" maxLength={3} autoComplete="off" spellCheck={false} value={options.from} onChange={(event) => setOptions({ ...options, from: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="currency-to">To currency code</Label>
            <Input id="currency-to" className="h-11 font-mono uppercase" maxLength={3} autoComplete="off" spellCheck={false} value={options.to} onChange={(event) => setOptions({ ...options, to: event.target.value })} />
          </div>
        </div>
      )}
      specs={{ input: "Amount and rate", output: "Conversion" }}
    />
  );
}
