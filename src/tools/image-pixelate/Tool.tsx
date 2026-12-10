import { Grid3X3 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { PixelPreview, SaveAsChoice } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const ImagePixelateTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Grid3X3}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ size: 10, saveAs: "auto" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Pixelate ${n} pictures` : "Pixelate")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <NumberField id="px-size" label="Block size in pixels (2 to 200)" value={o.size} min={2} max={200} onChange={(size) => set({ ...o, size })} />
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default ImagePixelateTool;
