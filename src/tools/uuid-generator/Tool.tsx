import { Hash } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { MAX_UUIDS, type UuidOptions } from "./engine";

export default function UuidGeneratorTool() {
  return (
    <TextToolShell<UuidOptions>
      config={config}
      icon={Hash}
      colorClass="bg-role-security"
      specs={{ input: "None", output: "TXT" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ count: 1, uppercase: false }}
      actionLabel={(o) => (o.count === 1 ? "Generate UUID" : `Generate ${o.count} UUIDs`)}
      renderCustomInput={(options, setOptions) => (
        <div className="flex flex-wrap items-end gap-6">
          <div className="space-y-2">
            <Label htmlFor="uuid-count">How many (1 to {MAX_UUIDS})</Label>
            <Input
              id="uuid-count"
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_UUIDS}
              className="w-28 min-h-11"
              value={options.count}
              onChange={(e) => {
                const n = Math.round(Number(e.target.value));
                setOptions({ ...options, count: Number.isFinite(n) ? Math.min(MAX_UUIDS, Math.max(1, n)) : 1 });
              }}
            />
          </div>
          <div className="flex min-h-11 items-center gap-3">
            <Switch id="uuid-upper" checked={options.uppercase} onCheckedChange={(uppercase) => setOptions({ ...options, uppercase })} />
            <Label htmlFor="uuid-upper">Uppercase letters</Label>
          </div>
        </div>
      )}
    />
  );
}
