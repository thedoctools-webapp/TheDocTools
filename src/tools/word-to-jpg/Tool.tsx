import { Image } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const WordToJpgTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Image}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ width: 800, quality: 90 }}
    reorderable={false}
    actionLabel={() => "Convert to JPG"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <NumberField id="wp-width" label="Layout width in pixels (320 to 2000)" value={o.width} min={320} max={2000} onChange={(width) => set({ ...o, width })} />
        <NumberField id="wp-quality" label="JPG quality (1 to 100, lower is smaller)" value={o.quality ?? 90} min={1} max={100} onChange={(quality) => set({ ...o, quality })} />
        <p className="text-sm text-muted-foreground">You get one tall picture of the whole document in a plain style, not one picture per page.</p>
      </div>
    )}
  />
);

export default WordToJpgTool;
