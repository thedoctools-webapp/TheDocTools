import { useId, useState } from "react";
import { Shield } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import config from "./tool.config";
import { sharePasswordProblem, type SecureShareOptions } from "./engine";

type Flag = "removeDetails" | "removeScripts" | "removeAttachments" | "removeComments" | "flattenForms";
const FLAGS: { key: Flag; label: string }[] = [
  { key: "removeDetails", label: "Remove document details (author, software, dates)" },
  { key: "removeScripts", label: "Remove scripts" },
  { key: "removeAttachments", label: "Remove attached files" },
  { key: "removeComments", label: "Remove comments and notes" },
  { key: "flattenForms", label: "Fix form answers in place" },
];

function Options({ o, set }: { o: SecureShareOptions; set: (o: SecureShareOptions) => void }) {
  const pwId = useId(), cfId = useId(), hintId = useId();
  const [show, setShow] = useState(false);
  const problem = sharePasswordProblem(o);
  return (
    <div className="space-y-5">
      <div className="space-y-1">
        {FLAGS.map((f) => (
          <label key={f.key} className="flex min-h-11 items-center justify-between gap-3 text-sm text-foreground">
            {f.label}
            <Switch checked={o[f.key]} onCheckedChange={(v) => set({ ...o, [f.key]: v })} aria-label={f.label} />
          </label>
        ))}
      </div>
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-foreground">Password (optional)</legend>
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
            {problem ?? (o.password ? "We can't recover this password. Keep it somewhere safe." : "Leave empty to share without a password.")}
          </p>
          <Button type="button" variant="outline" className="min-h-11" aria-pressed={show} onClick={() => setShow((s) => !s)}>
            {show ? "Hide password" : "Show password"}
          </Button>
        </div>
      </fieldset>
    </div>
  );
}

const SecurePdfSharingTool = () => (
  <ToolShell<SecureShareOptions>
    config={config}
    icon={Shield}
    colorClass="bg-role-security"
    loadEngine={() => import("./engine")}
    defaultOptions={{ removeDetails: true, removeScripts: true, removeAttachments: false, removeComments: false, flattenForms: false, password: "", confirm: "" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Prepare ${n} PDFs` : "Prepare for sharing")}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default SecurePdfSharingTool;
