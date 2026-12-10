import { BarChart3 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import { Group, PixelPreview } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type HistogramOptions } from "./engine";

const ImageHistogramTool = () => (
  <ToolShell<HistogramOptions>
    config={config}
    icon={BarChart3}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ view: "rgb", output: "chart" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Make histogram of ${n} pictures` : "Make histogram")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        {o.output === "chart" && <PixelPreview files={files} options={o} apply={apply} />}
        <Group label="File"><ChoiceButtons label="File" value={o.output} choices={[["chart", "Chart picture"], ["csv", "Numbers (CSV)"]]} onChange={(output) => set({ ...o, output })} /></Group>
        {o.output === "chart" && <Group label="Chart"><ChoiceButtons label="Chart" value={o.view} choices={[["rgb", "Red, green and blue"], ["brightness", "Brightness"], ["red", "Red"], ["green", "Green"], ["blue", "Blue"]]} onChange={(view) => set({ ...o, view })} /></Group>}
      </div>
    )}
  />
);

export default ImageHistogramTool;
