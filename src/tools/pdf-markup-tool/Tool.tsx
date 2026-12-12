import { Highlighter } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { CornerChoice, LongText, PagesChoice, SwatchRow } from "../shared/NoteControls";
import { NumberField } from "../shared/TextOptionControls";
import config from "./tool.config";
import { MAX_NOTE_CHARACTERS, SIZE_RANGE, WIDTH_RANGE, type MarkupOptions } from "./engine";

// Colours written into the user's PDF, not app theme colours.
const SWATCHES = [{ hex: "#fff59d", label: "Yellow" }, { hex: "#c8f7c5", label: "Green" }, { hex: "#cfe8ff", label: "Blue" }, { hex: "#ffd6e7", label: "Pink" }, { hex: "#ffffff", label: "White" }];

const PdfMarkupTool = () => (
  <ToolShell<MarkupOptions>
    config={config}
    icon={Highlighter}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ text: "", corner: "bottom-right", widthPercent: 40, fontSize: 10, color: "#fff59d", pages: "all" }}
    reorderable={false}
    actionLabel={() => "Print note on PDF"}
    renderOptions={(o, set) => (
      <div className="space-y-5">
        <LongText id="markup-text" label="Note" value={o.text} limit={MAX_NOTE_CHARACTERS} onChange={(text) => set({ ...o, text })} hint="Latin letters, numbers and common punctuation" />
        <CornerChoice value={o.corner} onChange={(corner) => set({ ...o, corner })} />
        <div className="flex flex-wrap items-end gap-4">
          <NumberField id="markup-width" label={`Box width, % of the page (${WIDTH_RANGE[0]} to ${WIDTH_RANGE[1]})`} value={o.widthPercent} min={WIDTH_RANGE[0]} max={WIDTH_RANGE[1]} onChange={(widthPercent) => set({ ...o, widthPercent })} />
          <NumberField id="markup-size" label={`Text size in points (${SIZE_RANGE[0]} to ${SIZE_RANGE[1]})`} value={o.fontSize} min={SIZE_RANGE[0]} max={SIZE_RANGE[1]} onChange={(fontSize) => set({ ...o, fontSize })} />
        </div>
        <SwatchRow id="markup-color" label="Box colour" value={o.color} swatches={SWATCHES} onChange={(color) => set({ ...o, color })} />
        <PagesChoice o={o} set={set} id="markup" />
        <p className="text-sm text-muted-foreground">The note is printed onto the page in a coloured box, so it shows in every reader and on paper. It covers whatever is under it and cannot be taken off again, so keep your original file. For a note that can be removed later, use Annotate PDF.</p>
      </div>
    )}
  />
);

export default PdfMarkupTool;
