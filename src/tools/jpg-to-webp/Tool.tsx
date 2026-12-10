import { Image } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const JpgToWebpTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Image}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ quality: 90, background: "#ffffff" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Convert ${n} pictures` : "Convert to WebP")}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <NumberField id="cv-quality" label="Quality (1 to 100)" value={o.quality} min={1} max={100} onChange={(quality) => set({ ...o, quality })} />
      </div>
    )}
  />
);

export default JpgToWebpTool;
