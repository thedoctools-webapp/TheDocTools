import { KeyRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { MAX_SALT_BYTES, MIN_SALT_BYTES, type SaltOptions } from "./engine";

export default function SaltGeneratorTool() {
  return (
    <TextToolShell<SaltOptions>
      config={config}
      icon={KeyRound}
      colorClass="bg-role-security"
      specs={{ input: "None", output: "TXT" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ bytes: 16 }}
      actionLabel="Generate salt"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-2">
          <Label htmlFor="salt-bytes">Salt length in bytes ({MIN_SALT_BYTES} to {MAX_SALT_BYTES})</Label>
          <Input id="salt-bytes" type="number" inputMode="numeric" min={MIN_SALT_BYTES} max={MAX_SALT_BYTES} className="w-28 min-h-11" value={Number.isFinite(options.bytes) ? options.bytes : ""} onChange={(e) => setOptions({ bytes: e.target.value === "" ? Number.NaN : Number(e.target.value) })} />
        </div>
      )}
    />
  );
}
