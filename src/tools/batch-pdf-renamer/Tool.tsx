import { Edit } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import config from "./tool.config";
import { buildNames, type RenameOptions } from "./names";

function Options({ o, set, files }: { o: RenameOptions; set: (o: RenameOptions) => void; files: File[] }) {
  const preview = buildNames(files.slice(0, 3).map((f) => f.name), o);
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="rename-pattern">Name pattern</Label>
        <Input id="rename-pattern" className="min-h-11" value={o.pattern} maxLength={120}
          onChange={(e) => set({ ...o, pattern: e.target.value })} placeholder="invoice-{n}" />
        <p className="text-sm text-muted-foreground">Use {"{n}"} for the number, {"{name}"} for the original name, {"{date}"} for today.</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2">
          <Label htmlFor="rename-start">Start number</Label>
          <Input id="rename-start" className="min-h-11" inputMode="numeric" value={String(o.start)}
            onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); set({ ...o, start: v ? Number(v) : 0 }); }} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="rename-digits">Digits</Label>
          <Input id="rename-digits" className="min-h-11" inputMode="numeric" value={String(o.digits)}
            onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 1); set({ ...o, digits: v ? Math.min(6, Math.max(1, Number(v))) : 1 }); }} />
        </div>
      </div>
      {preview.length > 0 && (
        <div className="rounded-md border border-border/60 bg-muted/30 p-3">
          <p className="mb-1 text-sm font-medium text-foreground">Preview</p>
          <ul className="space-y-1 text-sm text-muted-foreground">
            {preview.map((n, i) => <li key={i} className="break-all font-mono">{n}</li>)}
            {files.length > 3 && <li>and {files.length - 3} more</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

const BatchPdfRenamerTool = () => (
  <ToolShell<RenameOptions>
    config={config}
    icon={Edit}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pattern: "document-{n}", start: 1, digits: 3 }}
    actionLabel={(n) => (n > 1 ? `Rename ${n} PDFs` : "Rename PDF")}
    renderOptions={(o, set, files) => <Options o={o} set={set} files={files} />}
  />
);

export default BatchPdfRenamerTool;
