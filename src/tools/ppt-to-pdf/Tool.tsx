import { FONT_COVERAGE_HINT } from "../shared/pdfFonts";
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
        <p className="text-sm text-muted-foreground">{FONT_COVERAGE_HINT} Arabic and Hebrew paragraphs are set from the right. A font is fetched from this site when a file needs it.</p>
      </div>
    )}
  />
);

export default PptToPdfTool;
