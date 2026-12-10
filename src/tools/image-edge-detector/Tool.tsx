import { ScanLine } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField, ChoiceButtons, CheckOption } from "../shared/TextOptionControls";
import { Group, PixelPreview } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type EdgeOptions } from "./engine";

const ImageEdgeDetectorTool = () => (
  <ToolShell<EdgeOptions>
    config={config}
    icon={ScanLine}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ look: "lines", level: 100, darkLines: false }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Find edges in ${n} pictures` : "Find edges")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <Group label="Show"><ChoiceButtons label="Show" value={o.look} choices={[["lines", "Lines"], ["strength", "Strength"]]} onChange={(look) => set({ ...o, look })} /></Group>
        {o.look === "lines" && <NumberField id="px-level" label="Level (1 to 1000)" value={o.level} min={1} max={1000} onChange={(level) => set({ ...o, level })} />}
        <CheckOption label="Dark lines on white" checked={o.darkLines} onChange={(darkLines) => set({ ...o, darkLines })} />
      </div>
    )}
  />
);

export default ImageEdgeDetectorTool;
