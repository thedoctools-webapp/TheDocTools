import { FONT_COVERAGE_HINT } from "../shared/pdfFonts";
import { Table } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ConversionNotice } from "../shared/ConversionNotice";
import { workerEngine } from "../shared/engineWorker";
import { CheckOption, ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_OPTIONS, type Options } from "./engine";

const ExcelToPdfTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Table}
    colorClass="bg-role-document"
    loadEngine={workerEngine<Options>("excel-to-pdf", () => import("./engine"))}
    defaultOptions={DEFAULT_OPTIONS}
    reorderable={false}
    actionLabel={() => "Convert to PDF"}
    notice={<ConversionNotice
      keeps="every visible sheet as a grid with values as the workbook shows them (dates, money, percentages), column widths, merged cells, bold, italic, text sizes and colours, cell fills, borders and each sheet's page direction."
      differs="fonts, charts, pictures and shapes (not drawn), conditional colours, page headers and footers, print areas and manual page breaks. Formulas are not recalculated: the saved results are printed. Hidden sheets, rows and columns are left out."
    />}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <ChoiceRow label="Paper" value={o.paper} choices={[["a4", "A4"], ["letter", "US Letter"]]} onChange={(paper) => set({ ...o, paper })} />
        <ChoiceRow label="Page direction" value={o.direction} choices={[["sheet", "As each sheet stores it"], ["portrait", "Upright"], ["landscape", "Sideways"]]} onChange={(direction) => set({ ...o, direction })} />
        <ChoiceRow label="Margins" value={o.margin} choices={[["narrow", "Narrow"], ["normal", "Normal"], ["wide", "Wide"]]} onChange={(margin) => set({ ...o, margin })} />
        <ChoiceRow label="Sheets wider than the page" value={o.wide} choices={[["fit", "Shrink to fit the width"], ["actual", "Keep the size, continue on more pages"]]} onChange={(wide) => set({ ...o, wide })} />
        <p className="text-sm text-muted-foreground">Shrinking stops at 40% so the text stays readable; columns that still do not fit follow on later pages.</p>
        <CheckOption label="Print each sheet's name above it" checked={o.names} onChange={(names) => set({ ...o, names })} />
        <CheckOption label="Draw a light line around every cell" checked={o.grid} onChange={(grid) => set({ ...o, grid })} />
        <ChoiceRow label="Characters the font lacks" value={o.missing} choices={[["refuse", "Stop and name them"], ["mark", "Print a ? in their place"]]} onChange={(missing) => set({ ...o, missing })} />
        <p className="text-sm text-muted-foreground">{FONT_COVERAGE_HINT} Arabic and Hebrew paragraphs are set from the right. A font is fetched from this site when a file needs it.</p>
      </div>
    )}
  />
);

export default ExcelToPdfTool;
