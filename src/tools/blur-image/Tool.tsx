import { Droplets } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { PixelPreview, SaveAsChoice } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const BlurImageTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Droplets}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ strength: 3, saveAs: "auto" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Blur ${n} pictures` : "Blur")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <NumberField id="px-strength" label="Strength in pixels (0.5 to 50)" value={o.strength} min={0.5} max={50} step={0.5} onChange={(strength) => set({ ...o, strength })} />
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default BlurImageTool;
