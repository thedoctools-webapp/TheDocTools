import { Sun } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { PixelPreview, SaveAsChoice } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const AdjustBrightnessTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Sun}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ percent: 120, saveAs: "auto" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Adjust brightness of ${n} pictures` : "Adjust brightness")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <NumberField id="px-percent" label="Brightness in % (0 to 300)" value={o.percent} min={0} max={300} onChange={(percent) => set({ ...o, percent })} />
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default AdjustBrightnessTool;
