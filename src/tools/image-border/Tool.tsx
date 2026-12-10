import { Frame } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { PixelPreview, SaveAsChoice } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const ImageBorderTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Frame}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ width: 20, color: "#000000", saveAs: "auto" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Add border to ${n} pictures` : "Add border")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <NumberField id="bd-width" label="Border width in pixels (1 to 2000)" value={o.width} min={1} max={2000} onChange={(width) => set({ ...o, width })} />
        <ColorField id="bd-color" label="Border colour" value={o.color} onChange={(color) => set({ ...o, color })} />
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default ImageBorderTool;
