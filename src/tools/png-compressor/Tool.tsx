import { Minimize2 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceRow, NumberField } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const PngCompressorTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Minimize2}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ colours: 0, maxSide: 0 }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Compress ${n} pictures` : "Compress")}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <ChoiceRow label="Colours" value={String(o.colours)} choices={[["0", "Keep every colour (no loss)"], ["256", "256"], ["64", "64"], ["16", "16"]]} onChange={(v) => set({ ...o, colours: Number(v) })} />
        <NumberField id="pc-side" label="Longest side in pixels (0 keeps the size)" value={o.maxSide} min={0} max={20000} onChange={(maxSide) => set({ ...o, maxSide })} />
      </div>
    )}
  />
);

export default PngCompressorTool;
