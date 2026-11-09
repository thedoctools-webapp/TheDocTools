import { FileX } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import config from "./tool.config";
import type { BlankPageOptions } from "./engine";

const PdfBlankPageRemoverTool = () => (
  <ToolShell<BlankPageOptions>
    config={config}
    icon={FileX}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ ignorePageNumbers: true }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Remove blank pages from ${n} PDFs` : "Remove blank pages")}
    renderOptions={(o, set) => (
      <div className="space-y-2">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <Label htmlFor="blank-page-numbers">Treat page-number-only pages as blank</Label>
          <Switch id="blank-page-numbers" checked={o.ignorePageNumbers} onCheckedChange={(v) => set({ ...o, ignorePageNumbers: v })} />
        </div>
        <p className="text-sm text-muted-foreground">Pages with any text, picture, line or form field are always kept.</p>
      </div>
    )}
  />
);

export default PdfBlankPageRemoverTool;
