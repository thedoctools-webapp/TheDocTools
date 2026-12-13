import { Presentation } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ConversionNotice } from "../shared/ConversionNotice";
import { workerEngine } from "../shared/engineWorker";
import { CheckOption, ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const PptToPdfTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Presentation}
    colorClass="bg-role-document"
    loadEngine={workerEngine<Options>("ppt-to-pdf", () => import("./engine"))}
    defaultOptions={{ hidden: false, missing: "refuse" }}
    reorderable={false}
    actionLabel={() => "Convert to PDF"}
    notice={<ConversionNotice
      keeps="one page per slide in the slide's own size, text boxes with their sizes, colours, bullets and alignment, PNG and JPG pictures, tables, rectangles, ellipses, lines and background colours."
      differs="the slide's fonts (the PDF fonts are used, so lines can break in other places), charts, SmartArt, other shapes, shadows and effects, colour blends, turned items, animations, speaker notes."
    />}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <CheckOption label="Also print hidden slides" checked={o.hidden} onChange={(hidden) => set({ ...o, hidden })} />
        <ChoiceRow label="Characters the font lacks" value={o.missing} choices={[["refuse", "Stop and name them"], ["mark", "Print a ? in their place"]]} onChange={(missing) => set({ ...o, missing })} />
        <p className="text-sm text-muted-foreground">The PDF fonts hold Latin, Greek and Cyrillic letters, numbers and common symbols. Arabic, Hebrew, Indian, Chinese, Japanese and Korean writing and emoji cannot be drawn.</p>
      </div>
    )}
  />
);

export default PptToPdfTool;
