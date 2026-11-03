import { useId } from "react";
import { ShieldCheck } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import config from "./tool.config";
import { describeBlocks, type PermissionOptions } from "./engine";

const PERMS: { key: Exclude<keyof PermissionOptions, "ownerPassword">; label: string }[] = [
  { key: "allowPrinting", label: "Allow printing" },
  { key: "allowCopying", label: "Allow copying text and images" },
  { key: "allowModifying", label: "Allow editing, comments and page changes" },
  { key: "allowFillingForms", label: "Allow filling in forms and signing" },
];

function Options({ o, set }: { o: PermissionOptions; set: (o: PermissionOptions) => void }) {
  const pwId = useId();
  const hintId = useId();
  const summary = describeBlocks(o);
  return (
    <div className="space-y-5">
      <fieldset className="space-y-3">
        <legend className="text-sm font-medium text-foreground">What people can do</legend>
        {PERMS.map((p) => (
          <label key={p.key} className="flex min-h-11 items-center justify-between gap-3 text-sm text-foreground">
            {p.label}
            <Switch checked={o[p.key]} onCheckedChange={(v) => set({ ...o, [p.key]: v })} aria-label={p.label} />
          </label>
        ))}
        <p className={`text-sm ${summary === "Nothing blocked" ? "text-destructive" : "text-muted-foreground"}`} role="status">
          {summary === "Nothing blocked" ? "Turn off at least one action to block." : `${summary}. The PDF still opens without a password.`}
        </p>
      </fieldset>
      <div className="space-y-1">
        <Label htmlFor={pwId}>Settings password (optional)</Label>
        <Input id={pwId} className="min-h-11" type="password" autoComplete="new-password" value={o.ownerPassword}
          aria-describedby={hintId} onChange={(e) => set({ ...o, ownerPassword: e.target.value })} />
        <p id={hintId} className="text-xs text-muted-foreground">
          Lets you change these limits later in apps like Acrobat. Leave it empty and a random one is used that nobody ever sees.
        </p>
      </div>
      <p className="text-xs text-muted-foreground">Most readers respect these limits, but some tools can ignore them. For private content use Protect PDF.</p>
    </div>
  );
}

const AddPdfPermissionsTool = () => (
  <ToolShell<PermissionOptions>
    config={config}
    icon={ShieldCheck}
    colorClass="bg-role-security"
    loadEngine={() => import("./engine")}
    defaultOptions={{ allowPrinting: false, allowCopying: false, allowModifying: false, allowFillingForms: true, ownerPassword: "" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Apply limits to ${n} PDFs` : "Apply limits")}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default AddPdfPermissionsTool;
