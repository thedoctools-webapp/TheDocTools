import { Key } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import config from "./tool.config";
import { MAX_TOKEN_BYTES, MAX_TOKEN_COUNT, MIN_TOKEN_BYTES, type TokenFormat, type TokenOptions } from "./engine";

const FORMATS: ReadonlyArray<readonly [TokenFormat, string]> = [["hex", "Hex"], ["base64url", "URL-safe Base64"]];
const typed = (value: string) => (value === "" ? Number.NaN : Number(value));

export default function SecureTokenGeneratorTool() {
  return (
    <TextToolShell<TokenOptions>
      config={config}
      icon={Key}
      colorClass="bg-role-security"
      specs={{ input: "None", output: "TXT" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ bytes: 32, format: "hex", count: 1 }}
      actionLabel={(o) => (o.count === 1 ? "Generate token" : `Generate ${o.count} tokens`)}
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-6">
            <div className="space-y-2">
              <Label htmlFor="token-bytes">Size in bytes ({MIN_TOKEN_BYTES} to {MAX_TOKEN_BYTES})</Label>
              <Input id="token-bytes" type="number" inputMode="numeric" min={MIN_TOKEN_BYTES} max={MAX_TOKEN_BYTES} className="w-28 min-h-11" value={Number.isFinite(options.bytes) ? options.bytes : ""} onChange={(e) => setOptions({ ...options, bytes: typed(e.target.value) })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="token-count">How many (1 to {MAX_TOKEN_COUNT})</Label>
              <Input id="token-count" type="number" inputMode="numeric" min={1} max={MAX_TOKEN_COUNT} className="w-28 min-h-11" value={Number.isFinite(options.count) ? options.count : ""} onChange={(e) => setOptions({ ...options, count: typed(e.target.value) })} />
            </div>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">Format</p>
            <ChoiceButtons label="Format" value={options.format} choices={FORMATS} onChange={(format) => setOptions({ ...options, format })} />
          </div>
        </div>
      )}
    />
  );
}
