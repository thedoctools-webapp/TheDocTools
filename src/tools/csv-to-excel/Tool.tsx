import { FileSpreadsheet } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const CsvToExcelTool = () => (
  <ToolShell<Options>
    config={config}
    icon={FileSpreadsheet}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ delimiter: "auto", numbers: "numbers" }}
    reorderable={false}
    actionLabel={() => "Convert to Excel"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <ChoiceRow label="Separator" value={o.delimiter} choices={[["auto", "Automatic"], [",", "Comma"], [";", "Semicolon"], ["\t", "Tab"], ["|", "Pipe"]]} onChange={(delimiter) => set({ ...o, delimiter })} />
        <ChoiceRow label="Numbers" value={o.numbers} choices={[["numbers", "Plain numbers become number cells"], ["text", "Keep every cell as text"]]} onChange={(numbers) => set({ ...o, numbers })} />
      </div>
    )}
  />
);

export default CsvToExcelTool;
