import { Maximize2 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import config from "./tool.config";
import { PAGE_SIZES, type PageSizeName, type PageSizeOptions } from "./engine";

const mm = (pt: number) => Math.round((pt * 25.4) / 72);

function Choice<T extends string>({ legend, value, items, onPick }: { legend: string; value: T; items: { v: T; label: string; hint?: string }[]; onPick: (v: T) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-foreground">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {items.map((it) => (
          <Button key={it.v} type="button" className="h-auto min-h-11 flex-col gap-0 py-2" variant={value === it.v ? "default" : "outline"}
            aria-pressed={value === it.v} onClick={() => onPick(it.v)}>
            <span>{it.label}</span>
            {it.hint && <span className="text-xs font-normal opacity-80">{it.hint}</span>}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

function Options({ o, set }: { o: PageSizeOptions; set: (o: PageSizeOptions) => void }) {
  const sizes = (Object.keys(PAGE_SIZES) as PageSizeName[]).map((k) => ({ v: k, label: k, hint: `${mm(PAGE_SIZES[k][0])} x ${mm(PAGE_SIZES[k][1])} mm` }));
  return (
    <div className="space-y-5">
      <Choice legend="Paper size" value={o.size} items={sizes} onPick={(size) => set({ ...o, size })} />
      <Choice legend="Direction" value={o.orientation} onPick={(orientation) => set({ ...o, orientation })} items={[
        { v: "auto", label: "Match each page" }, { v: "portrait", label: "Portrait" }, { v: "landscape", label: "Landscape" },
      ]} />
      <Choice legend="Content" value={o.mode} onPick={(mode) => set({ ...o, mode })} items={[
        { v: "fit", label: "Scale to fit", hint: "Nothing is cut off" }, { v: "keep", label: "Keep content size", hint: "Edges may be cut off" },
      ]} />
    </div>
  );
}

const PdfPageSizeChangerTool = () => (
  <ToolShell<PageSizeOptions>
    config={config}
    icon={Maximize2}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ size: "A4", orientation: "auto", mode: "fit" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Change size of ${n} PDFs` : "Change size")}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

export default PdfPageSizeChangerTool;
