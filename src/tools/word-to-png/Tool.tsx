import { Image } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const WordToPngTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Image}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ width: 800 }}
    reorderable={false}
    actionLabel={() => "Convert to PNG"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <NumberField id="wp-width" label="Layout width in pixels (320 to 2000)" value={o.width} min={320} max={2000} onChange={(width) => set({ ...o, width })} />
        <p className="text-sm text-muted-foreground">You get one tall picture of the whole document in a plain style, not one picture per page.</p>
      </div>
    )}
  />
);

export default WordToPngTool;
