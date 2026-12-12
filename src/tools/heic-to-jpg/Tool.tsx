import { Image } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const HeicToJpgTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Image}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ quality: 92, background: "#ffffff" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Convert ${n} photos` : "Convert to JPG")}
    renderOptions={(o, set) => (
      <div className="space-y-2">
        <NumberField id="heic-quality" label="Quality (1 to 100)" value={o.quality} min={1} max={100} onChange={(quality) => set({ ...o, quality })} />
        <p className="text-xs text-muted-foreground">Higher keeps more detail and makes a larger file. Any see-through area becomes white.</p>
      </div>
    )}
  />
);

export default HeicToJpgTool;
