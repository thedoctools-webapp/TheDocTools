import { Droplets } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { CheckOption, NumberField, TextField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { PixelPreview, SaveAsChoice } from "../shared/PixelControls";
import type { Raster } from "../shared/pixelImage";
import config from "./tool.config";
import { DEFAULT_OPTIONS, stamp, type Options } from "./engine";
import { textMask } from "./maskBrowser";

const preview = (raster: Raster, options: Options) => stamp(raster, options, textMask);
const NUMBERS = [["size", "Text size in % of the width (1 to 50)", 1, 50], ["opacity", "Opacity in % (1 to 100)", 1, 100], ["angle", "Angle in degrees (-180 to 180)", -180, 180]] as const;
const PLACE = [["x", "Position across in % (0 to 100)", 0, 100], ["y", "Position down in % (0 to 100)", 0, 100]] as const;

const ImageWatermarkPreviewerTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Droplets}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={DEFAULT_OPTIONS}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Add watermark to ${n} pictures` : "Add watermark")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={preview} />
        <TextField id="watermark-text" label="Watermark text" className="w-full max-w-md font-sans" value={o.text} onChange={(text) => set({ ...o, text })} />
        <div className="grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
          {NUMBERS.map(([key, label, min, max]) => <NumberField key={key} id={`watermark-${key}`} label={label} value={o[key]} min={min} max={max} onChange={(value) => set({ ...o, [key]: value })} />)}
          <ColorField id="watermark-color" label="Text colour" value={o.color} onChange={(color) => set({ ...o, color })} />
        </div>
        <CheckOption label="Repeat across the whole picture" checked={o.repeat} onChange={(repeat) => set({ ...o, repeat })} />
        {!o.repeat && (
          <div className="grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
            {PLACE.map(([key, label, min, max]) => <NumberField key={key} id={`watermark-${key}`} label={label} value={o[key]} min={min} max={max} onChange={(value) => set({ ...o, [key]: value })} />)}
          </div>
        )}
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default ImageWatermarkPreviewerTool;
