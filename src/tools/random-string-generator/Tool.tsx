import { Hash } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import config from "./tool.config";
import { MAX_STRING_COUNT, MAX_STRING_LENGTH, type RandomStringOptions, type StringCharset } from "./engine";

const CHARSETS: ReadonlyArray<readonly [StringCharset, string]> = [["alphanumeric", "Letters and digits"], ["alpha", "Letters"], ["numeric", "Digits"], ["hex", "Hex"], ["custom", "Custom"]];
const whole = (value: string, min: number, max: number) => {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

export default function RandomStringGeneratorTool() {
  return (
    <TextToolShell<RandomStringOptions>
      config={config}
      icon={Hash}
      colorClass="bg-role-security"
      specs={{ input: "None", output: "TXT" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ length: 32, count: 5, charset: "alphanumeric", custom: "" }}
      actionLabel={(o) => (o.count === 1 ? "Generate string" : `Generate ${o.count} strings`)}
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-6">
            <div className="space-y-2">
              <Label htmlFor="rs-length">Length (1 to {MAX_STRING_LENGTH})</Label>
              <Input id="rs-length" type="number" inputMode="numeric" min={1} max={MAX_STRING_LENGTH} className="w-28 min-h-11" value={options.length} onChange={(e) => setOptions({ ...options, length: whole(e.target.value, 1, MAX_STRING_LENGTH) })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="rs-count">How many (1 to {MAX_STRING_COUNT})</Label>
              <Input id="rs-count" type="number" inputMode="numeric" min={1} max={MAX_STRING_COUNT} className="w-28 min-h-11" value={options.count} onChange={(e) => setOptions({ ...options, count: whole(e.target.value, 1, MAX_STRING_COUNT) })} />
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">Characters to use</p>
            <ChoiceButtons label="Characters to use" value={options.charset} choices={CHARSETS} onChange={(charset) => setOptions({ ...options, charset })} />
          </div>
          {options.charset === "custom" && (
            <div className="space-y-2">
              <Label htmlFor="rs-custom">Your characters</Label>
              <Input id="rs-custom" className="min-h-11 max-w-md font-mono" autoComplete="off" spellCheck={false} value={options.custom} onChange={(e) => setOptions({ ...options, custom: e.target.value })} placeholder="For example: ABCDEF23456789" />
            </div>
          )}
        </div>
      )}
    />
  );
}
