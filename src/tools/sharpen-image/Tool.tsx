import { Zap } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { PixelPreview, SaveAsChoice } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const SharpenImageTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Zap}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ amount: 100, radius: 1.5, saveAs: "auto" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Sharpen ${n} pictures` : "Sharpen")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <div className="flex flex-wrap gap-4">
          <NumberField id="px-amount" label="Amount in % (1 to 300)" value={o.amount} min={1} max={300} onChange={(amount) => set({ ...o, amount })} />
          <NumberField id="px-radius" label="Radius in pixels (0.5 to 10)" value={o.radius} min={0.5} max={10} step={0.5} onChange={(radius) => set({ ...o, radius })} />
        </div>
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default SharpenImageTool;
