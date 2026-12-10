import { Sun } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { NumberField } from "../shared/TextOptionControls";
import { PixelPreview } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const ImageGammaTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Sun}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ gamma: 1.5 }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Adjust ${n} pictures` : "Adjust")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <NumberField id="px-gamma" label="Gamma (0.1 to 5)" value={o.gamma} min={0.1} max={5} step={0.1} onChange={(gamma) => set({ ...o, gamma })} />
      </div>
    )}
  />
);

export default ImageGammaTool;
