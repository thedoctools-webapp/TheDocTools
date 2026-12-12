import { Eraser } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { CheckOption, ChoiceButtons, NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { Group, PixelPreview } from "../shared/PixelControls";
import { toHex } from "../shared/colorMath";
import config from "./tool.config";
import { DEFAULT_OPTIONS, apply, type Options } from "./engine";

const RemoveBackgroundTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Eraser}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={DEFAULT_OPTIONS}
    reorderable={false}
    actionLabel={() => "Remove background"}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview
          files={files} options={o} apply={apply} checker
          pickHint="Click or tap the background in the preview to use its colour."
          onPick={({ color }) => { if (color.a > 0) set({ ...o, pick: "color", color: toHex({ ...color, a: 1 }) }); }}
        />
        <Group label="Background colour">
          <ChoiceButtons label="Background colour" value={o.pick} choices={[["auto", "Find it on the border"], ["color", "Choose it myself"]]} onChange={(pick) => set({ ...o, pick })} />
          <p className="text-xs text-muted-foreground">Find it on the border uses the colour most of the picture's outer edge has.</p>
        </Group>
        {o.pick === "color" && <ColorField id="background-color" label="Colour to remove" value={o.color} onChange={(color) => set({ ...o, color })} />}
        <NumberField id="background-tolerance" label="Tolerance (1 to 100)" value={o.tolerance} min={1} max={100} onChange={(tolerance) => set({ ...o, tolerance })} />
        <p className="text-xs text-muted-foreground">A low tolerance removes only colours very close to the background colour; a higher one also removes shadows and uneven areas, and may eat into the subject.</p>
        <Group label="Remove">
          <ChoiceButtons label="Remove" value={o.where} choices={[["edge", "Areas touching the border"], ["all", "That colour everywhere"]]} onChange={(where) => set({ ...o, where })} />
          <p className="text-xs text-muted-foreground">Areas touching the border keeps the same colour where it is enclosed by the subject, such as the white of an eye on a white background.</p>
        </Group>
        <CheckOption label="Soften the cut edge by one pixel" checked={o.soft} onChange={(soft) => set({ ...o, soft })} />
      </div>
    )}
  />
);

export default RemoveBackgroundTool;
