import { useId, useState } from "react";
import { Lock } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import config from "./tool.config";
import { checkPassword, type ProtectOptions } from "./engine";

const PERMS: { key: "allowPrinting" | "allowCopying" | "allowModifying"; label: string }[] = [
  { key: "allowPrinting", label: "Allow printing" },
  { key: "allowCopying", label: "Allow copying text and images" },
  { key: "allowModifying", label: "Allow editing and comments" },
];

function Options({ o, set }: { o: ProtectOptions; set: (o: ProtectOptions) => void }) {
  const pwId = useId();
  const cfId = useId();
  const hintId = useId();
  const [show, setShow] = useState(false);
  const problem = o.password || o.confirm ? checkPassword(o) : null;
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <Label htmlFor={pwId}>Password</Label>
        <Input id={pwId} className="min-h-11" type={show ? "text" : "password"} autoComplete="new-password" value={o.password}
          aria-describedby={hintId} onChange={(e) => set({ ...o, password: e.target.value })} />
      </div>
      <div className="space-y-1">
        <Label htmlFor={cfId}>Type it again</Label>
        <Input id={cfId} className="min-h-11" type={show ? "text" : "password"} autoComplete="new-password" value={o.confirm}
          aria-describedby={hintId} aria-invalid={!!problem} onChange={(e) => set({ ...o, confirm: e.target.value })} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={hintId} className={`text-sm ${problem ? "text-destructive" : "text-muted-foreground"}`} role={problem ? "alert" : undefined}>
          {problem ?? "We can't recover this password. Keep it somewhere safe."}
        </p>
        <Button type="button" variant="outline" className="min-h-11" aria-pressed={show} onClick={() => setShow((s) => !s)}>
          {show ? "Hide password" : "Show password"}
        </Button>
      </div>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-foreground">What people can do after opening it</legend>
        {PERMS.map((p) => (
          <label key={p.key} className="flex min-h-11 items-center justify-between gap-3 text-sm text-foreground">
            {p.label}
            <Switch checked={o[p.key]} onCheckedChange={(v) => set({ ...o, [p.key]: v })} aria-label={p.label} />
          </label>
        ))}
        <p className="text-xs text-muted-foreground">Most PDF readers respect these settings, but they are not a hard guarantee. The password itself is.</p>
      </fieldset>
    </div>
  );
}

const ProtectPdfTool = () => (
  <ToolShell<ProtectOptions>
    config={config}
    icon={Lock}
    colorClass="bg-role-security"
    loadEngine={() => import("./engine")}
    defaultOptions={{ password: "", confirm: "", allowPrinting: true, allowCopying: true, allowModifying: false }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Protect ${n} PDFs` : "Protect PDF")}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default ProtectPdfTool;
