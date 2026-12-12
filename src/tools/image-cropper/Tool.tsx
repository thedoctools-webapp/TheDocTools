import { useState } from "react";
import { Crop } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceButtons, NumberField } from "../shared/TextOptionControls";
import { Group, SaveAsChoice } from "../shared/PixelControls";
import { CropBoxEditor } from "../shared/CropBoxEditor";
import config from "./tool.config";
import { RATIOS, centredBox, type Options } from "./engine";

function CropOptions({ o, set, files }: { o: Options; set: (o: Options) => void; files: File[] }) {
  const [shape, setShape] = useState("free");
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const ratio = RATIOS.find(([key]) => key === shape)?.[2] ?? null;
  const max = size ? Math.max(size.width, size.height) : 100000;
  const outside = size && Number.isFinite(o.x + o.y + o.width + o.height) && (o.x < 0 || o.y < 0 || o.width < 1 || o.height < 1 || o.x + o.width > size.width || o.y + o.height > size.height);
  return (
    <div className="space-y-4">
      {files[0] && (
        <CropBoxEditor
          file={files[0]} box={o} ratio={ratio} onChange={(box) => set({ ...o, ...box })}
          onSize={(width, height) => { setSize({ width, height }); set({ ...o, ...centredBox(width, height, ratio) }); }}
        />
      )}
      <p role="status" className="text-sm text-muted-foreground">
        {size ? `Picture: ${size.width} x ${size.height} pixels. Box: ${Number.isFinite(o.width) ? o.width : "?"} x ${Number.isFinite(o.height) ? o.height : "?"} pixels.` : "Reading the picture."}
        {outside ? " The box does not fit inside the picture." : ""}
      </p>
      <Group label="Shape">
        <ChoiceButtons label="Shape" value={shape} choices={RATIOS.map(([key, text]) => [key, text] as const)} onChange={(next) => { setShape(next); const r = RATIOS.find(([key]) => key === next)?.[2] ?? null; if (size && r) set({ ...o, ...centredBox(size.width, size.height, r) }); }} />
      </Group>
      <div className="flex flex-wrap gap-4">
        <NumberField id="crop-x" label="Left" value={o.x} min={0} max={max} onChange={(x) => set({ ...o, x })} />
        <NumberField id="crop-y" label="Top" value={o.y} min={0} max={max} onChange={(y) => set({ ...o, y })} />
        <NumberField id="crop-width" label="Width" value={o.width} min={1} max={max} onChange={(width) => set({ ...o, width })} />
        <NumberField id="crop-height" label="Height" value={o.height} min={1} max={max} onChange={(height) => set({ ...o, height })} />
      </div>
      <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
    </div>
  );
}

const ImageCropperTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Crop}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ x: 0, y: 0, width: 0, height: 0, saveAs: "auto" }}
    reorderable={false}
    actionLabel={() => "Crop"}
    renderOptions={(o, set, files) => <CropOptions o={o} set={set} files={files} />}
  />
);

export default ImageCropperTool;
