import { Palette } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const ImageColorPaletteTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Palette}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ colours: 8 }}
    reorderable={false}
    actionLabel={() => "Find colours"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <NumberField id="pal-count" label="Number of colours (2 to 32)" value={o.colours} min={2} max={32} onChange={(colours) => set({ ...o, colours })} />
      </div>
    )}
  />
);

export default ImageColorPaletteTool;
