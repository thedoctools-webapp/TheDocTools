import { useEffect, useId, useState } from "react";
import { Scissors } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import PdfThumbnailGrid from "@/components/PdfThumbnailGrid";
import config from "./tool.config";
import type { SplitMode, SplitOptions } from "./engine";

const MODES: { value: SplitMode; label: string }[] = [
  { value: "all", label: "Every page" },
  { value: "range", label: "Custom ranges" },
  { value: "every", label: "Every N pages" },
  { value: "select", label: "Pick pages" },
];

function usePageCount(file: File | undefined) {
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    if (!file) return;
    let alive = true;
    setCount(null);
    (async () => {
      try {
        const { PDFDocument } = await import("pdf-lib");
        const doc = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
        if (alive) setCount(doc.getPageCount());
      } catch {
        if (alive) setCount(0);
      }
    })();
    return () => { alive = false; };
  }, [file]);
  return count;
}

function SplitOptionsPanel({ file, options, setOptions }: { file: File; options: SplitOptions; setOptions: (o: SplitOptions) => void }) {
  const count = usePageCount(file);
  const rangeId = useId();
  const everyId = useId();
  const selected = new Set(options.selected ?? []);
  const toggle = (i: number) => {
    const next = new Set(selected);
    if (next.has(i)) next.delete(i); else next.add(i);
    setOptions({ ...options, selected: [...next] });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        {count === null ? "Reading pages..." : count === 0 ? "Pages could not be read." : `${count} pages`}
      </p>
      <fieldset className="space-y-2">
        <legend className="text-sm text-foreground">Split by</legend>
        <div className="flex flex-wrap gap-2">
          {MODES.map((m) => (
            <Button key={m.value} type="button" className="min-h-11" aria-pressed={options.mode === m.value}
              variant={options.mode === m.value ? "default" : "outline"}
              onClick={() => setOptions({ ...options, mode: m.value })}>
              {m.label}
            </Button>
          ))}
        </div>
      </fieldset>
      {options.mode === "range" && (
        <div className="space-y-1">
          <Label htmlFor={rangeId}>Page ranges, one file each (for example 1-3, 4, 5-7)</Label>
          <Input id={rangeId} value={options.ranges ?? ""} placeholder="1-3, 4, 5-7" className="min-h-11"
            onChange={(e) => setOptions({ ...options, ranges: e.target.value })} />
        </div>
      )}
      {options.mode === "every" && (
        <div className="space-y-1">
          <Label htmlFor={everyId}>Pages per file</Label>
          <Input id={everyId} type="number" inputMode="numeric" min={1} max={count || undefined} className="min-h-11 w-28"
            value={options.everyN ?? 1}
            onChange={(e) => setOptions({ ...options, everyN: Number(e.target.value) })} />
        </div>
      )}
      {options.mode === "select" && !!count && (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">Press pages to put them in one new PDF ({selected.size} picked).</p>
          <PdfThumbnailGrid file={file} pageCount={count} selectedPages={selected} onTogglePage={toggle} selectionMode="include" />
        </div>
      )}
    </div>
  );
}

const SplitPdfTool = () => (
  <ToolShell<SplitOptions>
    config={config}
    icon={Scissors}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ mode: "all", ranges: "", everyN: 1, selected: [] }}
    reorderable={false}
    actionLabel={() => "Split PDF"}
    renderOptions={(options, setOptions, files) =>
      files[0] ? <SplitOptionsPanel file={files[0]} options={options} setOptions={setOptions} /> : null}
  />
);

export default SplitPdfTool;
