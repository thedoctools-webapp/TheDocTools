import { Printer } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import config from "./tool.config";
import type { PrintOptions } from "./engine";

type Flag = "flattenForms" | "printComments" | "actualSize";
const FLAGS: { key: Flag; label: string }[] = [
  { key: "flattenForms", label: "Fix form answers in place" },
  { key: "printComments", label: "Print comments, stamps and highlights" },
  { key: "actualSize", label: "Print at actual size (no shrinking)" },
];
const DUPLEX: { v: PrintOptions["duplex"]; label: string }[] = [
  { v: "none", label: "One-sided" }, { v: "long", label: "Two-sided, book style" }, { v: "short", label: "Two-sided, flip on top" },
];

function Options({ o, set }: { o: PrintOptions; set: (o: PrintOptions) => void }) {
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
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Sides</legend>
        <div className="flex flex-wrap gap-2">
          {DUPLEX.map((d) => (
            <Button key={d.v} type="button" className="min-h-11" aria-pressed={o.duplex === d.v} variant={o.duplex === d.v ? "default" : "outline"}
              onClick={() => set({ ...o, duplex: d.v })}>{d.label}</Button>
          ))}
        </div>
      </fieldset>
      <div className="space-y-2">
        <Label htmlFor="print-copies">Copies</Label>
        <Input id="print-copies" className="min-h-11 w-24" inputMode="numeric" value={String(o.copies)}
          onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 2); set({ ...o, copies: v ? Math.max(1, Number(v)) : 1 }); }} />
      </div>
      <p className="text-sm text-muted-foreground">Most PDF readers fill these into the print window. You can still change them there.</p>
    </div>
  );
}

const OptimizePdfPrintingTool = () => (
  <ToolShell<PrintOptions>
    config={config}
    icon={Printer}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ flattenForms: true, printComments: true, duplex: "none", actualSize: true, copies: 1 }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Set up ${n} PDFs for printing` : "Set up for printing")}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default OptimizePdfPrintingTool;
