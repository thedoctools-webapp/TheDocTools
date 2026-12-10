import { Minimize2 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const WordCompressorTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Minimize2}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ quality: 75, maxSide: 1920 }}
    reorderable={false}
    actionLabel={() => "Compress"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <NumberField id="oc-quality" label="Picture quality for JPG pictures (1 to 100, lower is smaller)" value={o.quality} min={1} max={100} onChange={(quality) => set({ ...o, quality })} />
        <NumberField id="oc-side" label="Longest side of a picture in pixels (0 keeps every picture's size)" value={o.maxSide} min={0} max={20000} onChange={(maxSide) => set({ ...o, maxSide })} />
      </div>
    )}
  />
);

export default WordCompressorTool;
