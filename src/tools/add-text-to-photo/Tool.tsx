import { Type } from "lucide-react";
import { Label } from "@/components/ui/label";
import ToolShell from "../shell/ToolShell";
import { CheckOption, ChoiceButtons, NumberField } from "../shared/TextOptionControls";
import { ColorField } from "../shared/ColorControls";
import { Group, PixelPreview, SaveAsChoice } from "../shared/PixelControls";
import type { Raster } from "../shared/pixelImage";
import { browserText } from "../shared/textLayerBrowser";
import config from "./tool.config";
import { DEFAULT_OPTIONS, MAX_CHARACTERS, addText, type Options } from "./engine";

const preview = (raster: Raster, options: Options) => addText(raster, options, browserText);

const AddTextToPhotoTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Type}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={DEFAULT_OPTIONS}
    reorderable={false}
    actionLabel={() => "Add text"}
    renderOptions={(o, set, files) => (
      <div className="space-y-4">
        <PixelPreview files={files} options={o} apply={preview} pickHint="Click or tap the preview to put the middle of the text there." onPick={({ x, y }) => set({ ...o, x, y })} />
        <div className="space-y-1">
          <Label htmlFor="photo-text">Text (press Enter for a new line)</Label>
          <textarea id="photo-text" rows={3} maxLength={MAX_CHARACTERS} className="block w-full max-w-xl rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground" value={o.text} onChange={(event) => set({ ...o, text: event.target.value })} />
        </div>
        <div className="grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-2">
          <NumberField id="photo-text-size" label="Letter height in % of the width (1 to 50)" value={o.size} min={1} max={50} step={0.5} onChange={(size) => set({ ...o, size })} />
          <NumberField id="photo-text-wrap" label="Longest line in % of the width (10 to 100)" value={o.wrap} min={10} max={100} onChange={(wrap) => set({ ...o, wrap })} />
          <NumberField id="photo-text-x" label="Position across in % (0 to 100)" value={o.x} min={0} max={100} onChange={(x) => set({ ...o, x })} />
          <NumberField id="photo-text-y" label="Position down in % (0 to 100)" value={o.y} min={0} max={100} onChange={(y) => set({ ...o, y })} />
          <ColorField id="photo-text-color" label="Text colour" value={o.color} onChange={(color) => set({ ...o, color })} />
          <NumberField id="photo-text-opacity" label="Opacity in % (1 to 100)" value={o.opacity} min={1} max={100} onChange={(opacity) => set({ ...o, opacity })} />
        </div>
        <Group label="Typeface">
          <ChoiceButtons label="Typeface" value={o.face} choices={[["sans", "Sans-serif"], ["serif", "Serif"], ["mono", "Monospace"]]} onChange={(face) => set({ ...o, face })} />
          <p className="text-xs text-muted-foreground">The letters are drawn with a typeface installed on this device, so they can look slightly different on another device.</p>
        </Group>
        <div className="flex flex-wrap gap-x-6">
          <CheckOption label="Bold" checked={o.bold} onChange={(bold) => set({ ...o, bold })} />
          <CheckOption label="Italic" checked={o.italic} onChange={(italic) => set({ ...o, italic })} />
        </div>
        <Group label="Line up">
          <ChoiceButtons label="Line up" value={o.align} choices={[["left", "Left"], ["center", "Centre"], ["right", "Right"]]} onChange={(align) => set({ ...o, align })} />
        </Group>
        <Group label="Edge">
          <ChoiceButtons label="Edge" value={o.edge} choices={[["shadow", "Soft shadow"], ["outline", "Outline"], ["none", "None"]]} onChange={(edge) => set({ ...o, edge })} />
          <p className="text-xs text-muted-foreground">The shadow or outline is black under light text and white under dark text, so the words stay readable on a busy photo.</p>
        </Group>
        <SaveAsChoice value={o.saveAs} onChange={(saveAs) => set({ ...o, saveAs })} />
      </div>
    )}
  />
);

export default AddTextToPhotoTool;
