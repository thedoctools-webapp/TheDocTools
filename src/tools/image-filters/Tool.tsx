import { Sparkles } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import { PixelPreview, SaveAsChoice, Group } from "../shared/PixelControls";
import config from "./tool.config";
import { apply, type Options } from "./engine";

const ImageFiltersTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Sparkles}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ filter: "grayscale", saveAs: "auto" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Apply filter to ${n} pictures` : "Apply filter")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <Group label="Filter"><ChoiceButtons label="Filter" value={o.filter} choices={[["grayscale", "Greyscale"], ["sepia", "Sepia"], ["vintage", "Vintage"], ["bw", "Black and white"]]} onChange={(filter) => set({ ...o, filter })} /></Group>
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default ImageFiltersTool;
