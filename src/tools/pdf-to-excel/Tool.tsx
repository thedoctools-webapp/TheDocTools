import { Table } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { PagesChoice } from "../shared/NoteControls";
import { ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const PdfToExcelTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Table}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pages: "all", range: "", sheets: "pages", numbers: "numbers", saveAs: "xlsx" }}
    reorderable={false}
    actionLabel={(_, o) => (o.saveAs === "csv" ? "Convert to CSV" : "Convert to Excel")}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <PagesChoice o={o} set={set} id="pte" />
        <ChoiceRow label="Save as" value={o.saveAs} choices={[["xlsx", "Excel workbook"], ["csv", "CSV"]]} onChange={(saveAs) => set({ ...o, saveAs })} />
        <ChoiceRow label="Pages go" value={o.sheets} choices={[["pages", o.saveAs === "csv" ? "Each in its own file" : "Each on its own sheet"], ["one", o.saveAs === "csv" ? "All in one file" : "All on one sheet"]]} onChange={(sheets) => set({ ...o, sheets })} />
        {o.saveAs === "xlsx" && (
          <ChoiceRow label="Numbers" value={o.numbers} choices={[["numbers", "Plain numbers become number cells"], ["text", "Keep every cell as text"]]} onChange={(numbers) => set({ ...o, numbers })} />
        )}
        <p className="text-sm text-muted-foreground">Columns are read from the gaps between pieces of text, not from drawn lines. Check them after converting.</p>
      </div>
    )}
  />
);

export default PdfToExcelTool;
