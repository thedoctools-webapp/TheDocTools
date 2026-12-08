import { Lock } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import type { XorOptions } from "./engine";
import config from "./tool.config";

const DIRECTIONS = [["encrypt", "Encrypt text"], ["decrypt", "Decrypt hex"]] as const;

export default function XorEncryptTool() {
  return (
    <TextToolShell<XorOptions>
      config={config}
      icon={Lock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ direction: "encrypt", key: "" }}
      actionLabel={(options) => (options.direction === "decrypt" ? "Decrypt" : "Encrypt")}
      safetyNotice="XOR with a repeating key is easy to break. Do not use it to protect passwords or private data."
      renderOptions={(options, setOptions) => (
        <div className="space-y-3">
          <ChoiceButtons label="Direction" value={options.direction} choices={DIRECTIONS} onChange={(direction) => setOptions({ ...options, direction })} />
          <div className="space-y-1">
            <Label htmlFor="xor-key">Key</Label>
            <Input id="xor-key" className="h-11 max-w-md font-mono" autoComplete="off" spellCheck={false} value={options.key} onChange={(event) => setOptions({ ...options, key: event.target.value })} placeholder="Your key" />
          </div>
        </div>
      )}
      specs={{ input: "Text or hex", output: "Hex or text", maxSize: "1 MB" }}
    />
  );
}
