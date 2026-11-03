import { useId, useState } from "react";
import { Unlock } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import config from "./tool.config";
import type { UnlockOptions } from "./engine";

function Options({ o, set, count }: { o: UnlockOptions; set: (o: UnlockOptions) => void; count: number }) {
  const pwId = useId();
  const hintId = useId();
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <Label htmlFor={pwId}>Password</Label>
        <div className="flex gap-2">
          <Input id={pwId} className="min-h-11" type={show ? "text" : "password"} autoComplete="current-password" value={o.password}
            aria-describedby={hintId} onChange={(e) => set({ password: e.target.value })} />
          <Button type="button" variant="outline" className="min-h-11 shrink-0" aria-pressed={show} onClick={() => setShow((s) => !s)}>
            {show ? "Hide" : "Show"}
          </Button>
        </div>
      </div>
      <p id={hintId} className="text-sm text-muted-foreground">
        Leave it empty if the PDF opens without a password but blocks printing or copying.
        {count > 1 && " Every file must use this same password."}
      </p>
    </div>
  );
}

const UnlockPdfTool = () => (
  <ToolShell<UnlockOptions>
    config={config}
    icon={Unlock}
    colorClass="bg-role-security"
    loadEngine={() => import("./engine")}
    defaultOptions={{ password: "" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Unlock ${n} PDFs` : "Unlock PDF")}
    renderOptions={(o, set, files) => <Options o={o} set={set} count={files.length} />}
  />
);

export default UnlockPdfTool;
