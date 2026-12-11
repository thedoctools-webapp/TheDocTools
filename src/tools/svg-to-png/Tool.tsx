import { Image } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const SvgToPngTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Image}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ width: 0, quality: 92, background: "#ffffff" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Convert ${n} files` : "Convert to PNG")}
    renderOptions={(o, set) => (
      <div className="space-y-1">
        <NumberField id="svg-width" label="Width in pixels (0 keeps the SVG's own size)" value={o.width} min={0} max={16384} onChange={(width) => set({ ...o, width })} />
        <p className="text-xs text-muted-foreground">The height follows so the shape is kept. Up to 16,384 pixels wide.</p>
      </div>
    )}
  />
);

export default SvgToPngTool;
