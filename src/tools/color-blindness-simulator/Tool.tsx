import { Eye } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { SelectField } from "../shared/TextOptionControls";
import { PixelPreview, SaveAsChoice } from "../shared/PixelControls";
import config from "./tool.config";
import { VISION, VISION_TYPES, apply, type Options } from "./engine";

const CHOICES = VISION_TYPES.map((type) => [type, `${VISION[type].name} | ${VISION[type].about.toLowerCase()}`] as const);

const ColorBlindnessSimulatorTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Eye}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ type: "deuteranopia", saveAs: "png" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Simulate ${n} pictures` : "Simulate")}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={apply} />
        <SelectField id="vision-type" label="Kind of colour vision" value={o.type} choices={CHOICES} onChange={(type) => set({ ...o, type })} />
        <p className="text-xs text-muted-foreground">A model of how colours shift, not a medical test. Greys and see-through areas stay as they are.</p>
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default ColorBlindnessSimulatorTool;
