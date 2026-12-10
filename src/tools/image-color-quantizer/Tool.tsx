import { Grid3X3 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { PixelPreview } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const ImageColorQuantizerTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Grid3X3}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ colours: 8 }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Reduce colours of ${n} pictures` : "Reduce colours")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <NumberField id="px-colours" label="Colours (2 to 256)" value={o.colours} min={2} max={256} onChange={(colours) => set({ ...o, colours })} />
      </div>
    )}
  />
);

export default ImageColorQuantizerTool;
