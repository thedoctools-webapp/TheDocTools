import { FileInput } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import { SheetControls } from "../shared/SheetControls";
import { DEFAULT_SHEET } from "../shared/textPdf";
import config from "./tool.config";
import type { Options } from "./engine";

const WordToPdfTool = () => (
  <ToolShell<Options>
    config={config}
    icon={FileInput}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ ...DEFAULT_SHEET, paper: "document", edges: true }}
    reorderable={false}
    actionLabel={() => "Convert to PDF"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <SheetControls o={o} set={set} id="wtp" documentPaper />
        <CheckOption label="Print the document's header and footer on every page" checked={o.edges} onChange={(edges) => set({ ...o, edges })} />
        <p className="text-sm text-muted-foreground">Carried over: text, headings, numbered and bulleted lists, bold, italic, text colours, tables as grids, PNG and JPG pictures, header and footer. The pages are set again from that content, so fonts, spacing and where pages end differ from Word. Charts, shapes, text effects and columns are not drawn.</p>
      </div>
    )}
  />
);

export default WordToPdfTool;
