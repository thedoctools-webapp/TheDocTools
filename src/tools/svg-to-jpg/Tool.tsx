import { Image } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import config from "./tool.config";
import type { Options } from "./engine";

const SvgToJpgTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Image}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ width: 0, quality: 92, background: "#ffffff" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Convert ${n} files` : "Convert to JPG")}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <div className="space-y-1">
          <NumberField id="svg-width" label="Width in pixels (0 keeps the SVG's own size)" value={o.width} min={0} max={16384} onChange={(width) => set({ ...o, width })} />
          <p className="text-xs text-muted-foreground">The height follows so the shape is kept. Up to 16,384 pixels wide.</p>
        </div>
        <NumberField id="svg-quality" label="Quality (1 to 100)" value={o.quality} min={1} max={100} onChange={(quality) => set({ ...o, quality })} />
        <ColorField id="svg-background" label="Background for see-through areas" value={o.background} onChange={(background) => set({ ...o, background })} />
      </div>
    )}
  />
);

export default SvgToJpgTool;
