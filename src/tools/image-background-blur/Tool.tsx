import { Focus } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField, CheckOption } from "../shared/TextOptionControls";
import { PixelPreview, SaveAsChoice } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const ImageBackgroundBlurTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Focus}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ strength: 8, size: 50, soft: true, saveAs: "auto" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Blur background of ${n} pictures` : "Blur background")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <div className="flex flex-wrap gap-4">
          <NumberField id="px-strength" label="Strength in pixels (0.5 to 50)" value={o.strength} min={0.5} max={50} step={0.5} onChange={(strength) => set({ ...o, strength })} />
          <NumberField id="px-size" label="Sharp area in % (10 to 90)" value={o.size} min={10} max={90} onChange={(size) => set({ ...o, size })} />
        </div>
        <CheckOption label="Soft edge" checked={o.soft} onChange={(soft) => set({ ...o, soft })} />
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default ImageBackgroundBlurTool;
