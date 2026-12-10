import { Palette } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { PixelPreview, SaveAsChoice } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const ImageSaturationTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Palette}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ percent: 150, saveAs: "auto" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Adjust saturation of ${n} pictures` : "Adjust saturation")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <NumberField id="px-percent" label="Saturation in % (0 to 300)" value={o.percent} min={0} max={300} onChange={(percent) => set({ ...o, percent })} />
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default ImageSaturationTool;
