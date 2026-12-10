import { RotateCw } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import { Group, PixelPreview, SaveAsChoice } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const ImageRotatorTool = () => (
  <ToolShell<Options>
    config={config}
    icon={RotateCw}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ turn: "90", saveAs: "auto" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Rotate ${n} pictures` : "Rotate")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <Group label="Turn"><ChoiceButtons label="Turn" value={o.turn} choices={[["90", "Quarter turn right"], ["180", "Upside down"], ["270", "Quarter turn left"]]} onChange={(turn) => set({ ...o, turn })} /></Group>
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default ImageRotatorTool;
