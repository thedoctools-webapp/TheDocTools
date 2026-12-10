import { FileJson } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const ExcelToJsonTool = () => (
  <ToolShell<Options>
    config={config}
    icon={FileJson}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ sheets: "all", shape: "objects", dates: "iso" }}
    reorderable={false}
    actionLabel={() => "Convert to JSON"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <ChoiceRow label="Sheets" value={o.sheets} choices={[["all", "All sheets"], ["first", "First sheet only"]]} onChange={(sheets) => set({ ...o, sheets })} />
        <ChoiceRow label="Rows" value={o.shape} choices={[["objects", "Objects named by the first row"], ["arrays", "Plain lists"]]} onChange={(shape) => set({ ...o, shape })} />
        <ChoiceRow label="Dates" value={o.dates} choices={[["iso", "ISO text (2024-03-05)"], ["number", "Stored number (45356)"]]} onChange={(dates) => set({ ...o, dates })} />
      </div>
    )}
  />
);

export default ExcelToJsonTool;
