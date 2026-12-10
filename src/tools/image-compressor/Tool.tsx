import { Minimize2 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceRow, NumberField } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const ImageCompressorTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Minimize2}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ quality: 75, maxSide: 0, format: "same" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Compress ${n} pictures` : "Compress")}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <ChoiceRow label="Save as" value={o.format} choices={[["same", "Same type as the original"], ["jpg", "JPG"], ["webp", "WebP"], ["png", "PNG"]]} onChange={(format) => set({ ...o, format })} />
        <NumberField id="ic-quality" label="Quality (1 to 100, lower is smaller)" value={o.quality} min={1} max={100} onChange={(quality) => set({ ...o, quality })} />
        <NumberField id="ic-side" label="Longest side in pixels (0 keeps the size)" value={o.maxSide} min={0} max={20000} onChange={(maxSide) => set({ ...o, maxSide })} />
      </div>
    )}
  />
);

export default ImageCompressorTool;
