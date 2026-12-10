import { RotateCw } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import { Group } from "../shared/PixelControls";
import config from "./tool.config";
import type { OrientationOptions } from "./engine";

const ImageOrientationFixerTool = () => (
  <ToolShell<OrientationOptions>
    config={config}
    icon={RotateCw}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ turn: 0 }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Fix orientation of ${n} pictures` : "Fix orientation")}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <Group label="Extra turn, clockwise"><ChoiceButtons label="Extra turn, clockwise" value={String(o.turn) as "0" | "90" | "180" | "270"} choices={[["0", "None"], ["90", "90 degrees"], ["180", "180 degrees"], ["270", "270 degrees"]]} onChange={(turn) => set({ ...o, turn: Number(turn) as 0 | 90 | 180 | 270 })} /></Group>
      </div>
    )}
  />
);

export default ImageOrientationFixerTool;
