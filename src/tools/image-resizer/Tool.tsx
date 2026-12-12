import { Move } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceButtons, NumberField } from "../shared/TextOptionControls";
import { Group, PixelPreview, SaveAsChoice, usePictureSize } from "../shared/PixelControls";
import { Button } from "@/components/ui/button";
import config from "./tool.config";
import { MAX_SIDE, PRESETS, apply, plan, type Options } from "./engine";

const EXPLAIN: Record<Options["mode"], string> = {
  fit: "As large as fits inside this width and height. The shape is kept, so one side may come out shorter.",
  cover: "Exactly this width and height. The picture is scaled to cover the box and the overflow is trimmed evenly.",
  exact: "Exactly this width and height. The picture is stretched when the shape differs.",
  percent: "Both sides are multiplied by the same percent. 50 halves the size, 200 doubles it.",
};

function ResultSize({ files, o }: { files: File[]; o: Options }) {
  const size = usePictureSize(files[0]);
  let text = "Reading the picture.";
  if (size) {
    try { const p = plan(size.width, size.height, o); text = `${size.width} x ${size.height} pixels becomes ${p.width} x ${p.height} pixels.`; }
    catch (e) { text = (e as Error).message; }
  }
  return <p role="status" className="text-sm text-muted-foreground">{text}{files.length > 1 ? ` Shown for the first of ${files.length} pictures.` : ""}</p>;
}

const ImageResizerTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Move}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ mode: "fit", width: 1080, height: 1080, percent: 50, saveAs: "auto" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Resize ${n} pictures` : "Resize")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <ResultSize files={files} o={o} />
        <Group label="How to resize">
          <ChoiceButtons label="How to resize" value={o.mode} choices={[["fit", "Fit inside"], ["cover", "Fill and trim"], ["exact", "Stretch"], ["percent", "Percent"]]} onChange={(mode) => set({ ...o, mode })} />
          <p className="text-xs text-muted-foreground">{EXPLAIN[o.mode]}</p>
        </Group>
        {o.mode === "percent" ? (
          <NumberField id="rs-percent" label="Percent (1 to 1000)" value={o.percent} min={1} max={1000} step={0.1} onChange={(percent) => set({ ...o, percent })} />
        ) : (
          <>
            <div className="flex flex-wrap gap-4">
              <NumberField id="rs-width" label="Width in pixels" value={o.width} min={1} max={MAX_SIDE} onChange={(width) => set({ ...o, width })} />
              <NumberField id="rs-height" label="Height in pixels" value={o.height} min={1} max={MAX_SIDE} onChange={(height) => set({ ...o, height })} />
            </div>
            <Group label="Common sizes">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Common sizes">
                {PRESETS.map((p) => (
                  <Button key={p.label} type="button" size="sm" variant={o.mode === "cover" && o.width === p.width && o.height === p.height ? "default" : "outline"} aria-pressed={o.mode === "cover" && o.width === p.width && o.height === p.height} onClick={() => set({ ...o, mode: "cover", width: p.width, height: p.height })}>
                    {p.label} ({p.width} x {p.height})
                  </Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">A common size switches to Fill and trim, so the result has exactly that size without being stretched.</p>
            </Group>
          </>
        )}
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default ImageResizerTool;
