import { Fingerprint } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import type { HmacHash, HmacOptions } from "./engine";
import config from "./tool.config";

const HASHES: ReadonlyArray<readonly [HmacHash, string]> = [["SHA-256", "SHA-256"], ["SHA-384", "SHA-384"], ["SHA-512", "SHA-512"], ["SHA-1", "SHA-1 (legacy)"]];

export default function HmacGeneratorTool() {
  return (
    <TextToolShell<HmacOptions>
      config={config}
      icon={Fingerprint}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ key: "", hash: "SHA-256" }}
      actionLabel="Generate HMAC"
      renderOptions={(options, setOptions) => (
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="hmac-key">Secret key</Label>
            <Input id="hmac-key" className="h-11 max-w-md font-mono" autoComplete="off" spellCheck={false} value={options.key} onChange={(event) => setOptions({ ...options, key: event.target.value })} placeholder="Your secret key" />
          </div>
          <ChoiceButtons label="Hash" value={options.hash} choices={HASHES} onChange={(hash) => setOptions({ ...options, hash })} />
        </div>
      )}
      specs={{ input: "Message", output: "HMAC (hex)", maxSize: "1 MB" }}
    />
  );
}
