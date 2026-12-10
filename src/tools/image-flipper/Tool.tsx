import { FlipHorizontal } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import { Group, PixelPreview, SaveAsChoice } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const ImageFlipperTool = () => (
  <ToolShell<Options>
    config={config}
    icon={FlipHorizontal}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ way: "horizontal", saveAs: "auto" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Flip ${n} pictures` : "Flip")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <Group label="Direction"><ChoiceButtons label="Direction" value={o.way} choices={[["horizontal", "Left to right"], ["vertical", "Top to bottom"], ["both", "Both"]]} onChange={(way) => set({ ...o, way })} /></Group>
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default ImageFlipperTool;
