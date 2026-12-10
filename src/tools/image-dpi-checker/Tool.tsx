import { Ruler } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const ImageDpiCheckerTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Ruler}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ printDpi: 300 }}
    reorderable={false}
    actionLabel={() => "Check DPI"}
    renderOptions={(o, set) => (
      <NumberField id="dpi-print" label="DPI you plan to print at (1 to 4800)" value={o.printDpi} min={1} max={4800} onChange={(printDpi) => set({ ...o, printDpi })} />
    )}
  />
);

export default ImageDpiCheckerTool;
