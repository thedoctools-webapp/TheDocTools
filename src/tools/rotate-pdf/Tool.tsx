import { useEffect, useRef, useState } from "react";
import { RotateCw } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { Button } from "@/components/ui/button";
import config from "./tool.config";
import type { RotateOptions } from "./engine";

const ANGLES = [
  { value: 0, label: "None" },
  { value: 90, label: "+90° clockwise" },
  { value: 180, label: "180°" },
  { value: 270, label: "-90° counter-clockwise" },
];

/** Per-page grid, shown only when a single file is selected. */
function PageGrid({ file, options, setOptions }: { file: File; options: RotateOptions; setOptions: (o: RotateOptions) => void }) {
  const [count, setCount] = useState<number | null>(null);
  // Per-page turns only apply to this file: clear them when the grid goes away
  // (file removed or more files added) so a batch never inherits them.
  const latest = useRef({ options, setOptions });
  latest.current = { options, setOptions };
  useEffect(() => () => {
    const { options: o, setOptions: set } = latest.current;
    if (o.perPage) set({ ...o, perPage: undefined });
  }, []);
  useEffect(() => {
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

  if (count === null) return <p className="text-sm text-muted-foreground">Reading pages...</p>;
  if (count === 0) return <p className="text-sm text-muted-foreground">Pages could not be read. The whole file will still be rotated by the angle above.</p>;
  if (count > 200) return <p className="text-sm text-muted-foreground">{count} pages | every page is rotated by the angle above.</p>;

  const per = options.perPage ?? [];
  const turn = (i: number) => {
    const next = Array.from({ length: count }, (_, k) => per[k] ?? 0);
    next[i] = (next[i] + 90) % 360;
    setOptions({ ...options, perPage: next });
  };
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">Press a page to turn just that page by 90°.</p>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-6" aria-label="Pages">
        {Array.from({ length: count }, (_, i) => {
          const total = ((options.angle + (per[i] ?? 0)) % 360 + 360) % 360;
          return (
            <li key={i}>
              <button
                type="button"
                onClick={() => turn(i)}
                aria-label={`Page ${i + 1}, turns ${total} degrees. Press to add 90 degrees.`}
                className="flex min-h-11 w-full flex-col items-center gap-1 rounded-xl border border-border bg-muted p-3 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  aria-hidden="true"
                  className="flex h-14 w-10 items-center justify-center rounded border border-border bg-background text-xs font-bold text-muted-foreground transition-transform"
                  style={{ transform: `rotate(${total}deg)` }}
                >
                  {i + 1}
                </span>
                <span className="text-xs text-muted-foreground">{total}°</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const RotatePdfTool = () => (
  <ToolShell<RotateOptions>
    config={config}
    icon={RotateCw}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ angle: 90 }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Rotate ${n} PDFs` : "Rotate PDF")}
    renderOptions={(options, setOptions, files) => (
      <div className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="text-sm text-foreground">{files.length > 1 ? "Turn every page in every file by" : "Turn every page by"}</legend>
          <div className="flex flex-wrap gap-2">
            {ANGLES.filter((a) => files.length === 1 || a.value !== 0).map((a) => (
              <Button
                key={a.value}
                type="button"
                variant={options.angle === a.value ? "default" : "outline"}
                className="min-h-11"
                aria-pressed={options.angle === a.value}
                onClick={() => setOptions({ ...options, angle: a.value })}
              >
                {a.label}
              </Button>
            ))}
          </div>
        </fieldset>
        {files.length === 1 && <PageGrid file={files[0]} options={options} setOptions={setOptions} />}
      </div>
    )}
  />
);

export default RotatePdfTool;
