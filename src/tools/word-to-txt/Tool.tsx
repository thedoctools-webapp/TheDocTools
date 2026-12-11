import { FileText } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const WordToTxtTool = () => (
  <ToolShell<Options>
    config={config}
    icon={FileText}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ blankLines: false, notes: true }}
    reorderable={false}
    actionLabel={() => "Convert to TXT"}
    renderOptions={(o, set) => (
      <div>
        <CheckOption label="Put an empty line between paragraphs" checked={o.blankLines} onChange={(blankLines) => set({ ...o, blankLines })} />
        <CheckOption label="List footnotes and endnotes at the end" checked={o.notes} onChange={(notes) => set({ ...o, notes })} />
      </div>
    )}
  />
);

export default WordToTxtTool;
