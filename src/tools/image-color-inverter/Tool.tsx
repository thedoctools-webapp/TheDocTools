import { Contrast } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { PixelPreview } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const ImageColorInverterTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Contrast}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ strength: 100 }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Invert ${n} pictures` : "Invert")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <NumberField id="px-strength" label="Strength (0 to 100)" value={o.strength} min={0} max={100} onChange={(strength) => set({ ...o, strength })} />
      </div>
    )}
  />
);

export default ImageColorInverterTool;
