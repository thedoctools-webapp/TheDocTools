import { Image } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import config from "./tool.config";
import type { ToolConfig } from "../types";
import type { JpgToPdfOptions, Margin, Orientation, PageSize } from "./engine";

function Choice<T extends string>({ legend, value, items, onPick }: { legend: string; value: T; items: { v: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm text-foreground">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {items.map((it) => (
          <Button key={it.v} type="button" className="min-h-11" aria-pressed={value === it.v}
            variant={value === it.v ? "default" : "outline"} onClick={() => onPick(it.v)}>
            {it.label}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

function Options({ o, set }: { o: JpgToPdfOptions; set: (o: JpgToPdfOptions) => void }) {
  const size = o.pageSize ?? "image";
  return (
    <div className="space-y-4">
      <Choice<PageSize> legend="Page size" value={size} onPick={(v) => set({ ...o, pageSize: v })}
        items={[{ v: "image", label: "Same as picture" }, { v: "a4", label: "A4" }, { v: "letter", label: "Letter" }]} />
      {size !== "image" && (
        <>
          <Choice<Orientation> legend="Direction" value={o.orientation ?? "auto"} onPick={(v) => set({ ...o, orientation: v })}
            items={[{ v: "auto", label: "Match each picture" }, { v: "portrait", label: "Portrait" }, { v: "landscape", label: "Landscape" }]} />
          <Choice<Margin> legend="Border" value={o.margin ?? "small"} onPick={(v) => set({ ...o, margin: v })}
            items={[{ v: "none", label: "None" }, { v: "small", label: "Small" }, { v: "large", label: "Large" }]} />
        </>
      )}
      <p className="text-sm text-muted-foreground">One page per picture, in the order shown. Sideways phone photos are turned upright.</p>
    </div>
  );
}

/** Shared by JPG to PDF and PNG to PDF: same engine, separate pages. */
export const ImagesToPdfTool = ({ config: cfg = config }: { config?: ToolConfig }) => (
  <ToolShell<JpgToPdfOptions>
    config={cfg}
    icon={Image}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pageSize: "image", orientation: "auto", margin: "small" }}
    reorderable
    actionLabel={(n) => `Convert ${n} picture${n === 1 ? "" : "s"} to PDF`}
    renderOptions={(o, set) => <Options o={o} set={set} />}
  />
);

const JpgToPdfTool = () => <ImagesToPdfTool />;

export default JpgToPdfTool;
