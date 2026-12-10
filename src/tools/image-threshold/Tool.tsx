import { Contrast } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { PixelPreview } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const ImageThresholdTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Contrast}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ level: 128 }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Apply threshold to ${n} pictures` : "Apply threshold")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <NumberField id="px-level" label="Level (1 to 255)" value={o.level} min={1} max={255} onChange={(level) => set({ ...o, level })} />
      </div>
    )}
  />
);

export default ImageThresholdTool;
