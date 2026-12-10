import { FileSpreadsheet } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { CheckOption, ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const ExcelToCsvTool = () => (
  <ToolShell<Options>
    config={config}
    icon={FileSpreadsheet}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ sheets: "all", separator: ",", numbers: "stored", dates: "iso", guard: true }}
    reorderable={false}
    actionLabel={() => "Convert to CSV"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <ChoiceRow label="Sheets" value={o.sheets} choices={[["all", "All sheets"], ["first", "First sheet only"]]} onChange={(sheets) => set({ ...o, sheets })} />
        <ChoiceRow label="Separator" value={o.separator} choices={[[",", "Comma"], [";", "Semicolon"], ["\t", "Tab"]]} onChange={(separator) => set({ ...o, separator })} />
        <ChoiceRow label="Numbers" value={o.numbers} choices={[["stored", "Every stored digit"], ["shown", "As shown in Excel"]]} onChange={(numbers) => set({ ...o, numbers })} />
        <ChoiceRow label="Dates" value={o.dates} choices={[["iso", "ISO (2024-03-05)"], ["shown", "As shown in Excel"]]} onChange={(dates) => set({ ...o, dates })} />
        <CheckOption label="Guard text cells that start with = + - or @ so they are not run as formulas" checked={o.guard} onChange={(guard) => set({ ...o, guard })} />
      </div>
    )}
  />
);

export default ExcelToCsvTool;
