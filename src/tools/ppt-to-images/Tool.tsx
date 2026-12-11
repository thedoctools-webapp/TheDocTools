import { Image } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const PptToImagesTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Image}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ where: "slides", saveAs: "original" }}
    reorderable={false}
    actionLabel={() => "Save pictures"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <ChoiceRow<Options["where"]> label="Pictures to save" value={o.where} choices={[["slides", "Pictures on slides"], ["all", "Every picture in the file"]]} onChange={(where) => set({ ...o, where })} />
        <ChoiceRow<Options["saveAs"]> label="Save as" value={o.saveAs} choices={[["original", "As stored"], ["png", "PNG"], ["jpg", "JPG"]]} onChange={(saveAs) => set({ ...o, saveAs })} />
        <p className="text-sm text-muted-foreground">This saves the picture files stored in the presentation. It does not turn whole slides into pictures.</p>
      </div>
    )}
  />
);

export default PptToImagesTool;
