import { StickyNote } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { CornerChoice, LongText, PagesChoice, SwatchRow } from "../shared/NoteControls";
import { TextField } from "../shared/TextOptionControls";
import config from "./tool.config";
import { MAX_COMMENT_CHARACTERS, type AnnotateOptions } from "./engine";

// Colours written into the user's PDF, not app theme colours.
const SWATCHES = [{ hex: "#ffeb3b", label: "Yellow" }, { hex: "#8bf08b", label: "Green" }, { hex: "#7fd3ff", label: "Blue" }, { hex: "#ff9ed2", label: "Pink" }, { hex: "#ffb74d", label: "Orange" }];

const AnnotatePdfTool = () => (
  <ToolShell<AnnotateOptions>
    config={config}
    icon={StickyNote}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ text: "", author: "", corner: "top-right", color: "#ffeb3b", pages: "all" }}
    reorderable={false}
    actionLabel={() => "Add comment"}
    renderOptions={(o, set) => (
      <div className="space-y-5">
        <LongText id="annotate-text" label="Comment" value={o.text} limit={MAX_COMMENT_CHARACTERS} onChange={(text) => set({ ...o, text })} hint="Any language and emoji are kept" />
        <TextField id="annotate-author" label="Your name (optional, shown with the comment)" value={o.author} className="w-full max-w-xs" onChange={(author) => set({ ...o, author })} />
        <CornerChoice value={o.corner} onChange={(corner) => set({ ...o, corner })} />
        <SwatchRow id="annotate-color" label="Note icon colour" value={o.color} swatches={SWATCHES} onChange={(color) => set({ ...o, color })} />
        <PagesChoice o={o} set={set} id="annotate" />
        <p className="text-sm text-muted-foreground">The comment is added as a note icon in the chosen corner. Readers show its text when the icon is opened and in their comment list, and it can be deleted there later. The page itself is not changed. To print a note that is always visible, use PDF Markup.</p>
      </div>
    )}
  />
);

export default AnnotatePdfTool;
