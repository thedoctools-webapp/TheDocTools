import { KeyRound } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { MAX_LIST_COUNT, MAX_LIST_LENGTH, MIN_LIST_LENGTH, type PasswordListOptions } from "./engine";

const typed = (value: string) => (value === "" ? Number.NaN : Number(value));

export default function RandomPasswordListTool() {
  return (
    <TextToolShell<PasswordListOptions>
      config={config}
      icon={KeyRound}
      colorClass="bg-role-security"
      specs={{ input: "None", output: "TXT" }}
      loadEngine={() => import("./engine")}
      defaultOptions={{ count: 10, length: 16 }}
      actionLabel={(o) => (o.count === 1 ? "Generate password" : `Generate ${Number.isFinite(o.count) ? o.count : ""} passwords`)}
      renderCustomInput={(options, setOptions) => (
        <div className="flex flex-wrap items-end gap-6">
          <div className="space-y-2">
            <Label htmlFor="pl-count">How many (1 to {MAX_LIST_COUNT})</Label>
            <Input id="pl-count" type="number" inputMode="numeric" min={1} max={MAX_LIST_COUNT} className="w-28 min-h-11" value={Number.isFinite(options.count) ? options.count : ""} onChange={(e) => setOptions({ ...options, count: typed(e.target.value) })} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="pl-length">Length ({MIN_LIST_LENGTH} to {MAX_LIST_LENGTH})</Label>
            <Input id="pl-length" type="number" inputMode="numeric" min={MIN_LIST_LENGTH} max={MAX_LIST_LENGTH} className="w-28 min-h-11" value={Number.isFinite(options.length) ? options.length : ""} onChange={(e) => setOptions({ ...options, length: typed(e.target.value) })} />
          </div>
        </div>
      )}
    />
  );
}
