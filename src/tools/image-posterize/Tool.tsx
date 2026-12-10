import { Palette } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { PixelPreview } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const ImagePosterizeTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Palette}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ levels: 4 }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Posterize ${n} pictures` : "Posterize")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <NumberField id="px-levels" label="Levels per channel (2 to 64)" value={o.levels} min={2} max={64} onChange={(levels) => set({ ...o, levels })} />
      </div>
    )}
  />
);

export default ImagePosterizeTool;
