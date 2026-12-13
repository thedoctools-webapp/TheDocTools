import { FileInput } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ConversionNotice } from "../shared/ConversionNotice";
import { workerEngine } from "../shared/engineWorker";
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
    loadEngine={workerEngine<Options>("word-to-pdf", () => import("./engine"))}
    notice={<ConversionNotice
      keeps="text, headings, numbered and bulleted lists, bold, italic, text colours, tables as grids with their shading, PNG and JPG pictures, the header and footer with real page numbers, and the document's paper size and margins."
      differs="fonts, spacing and where pages end (the pages are set again from the content), charts, shapes, text boxes in place, columns, text effects, pictures inside tables and pictures of other types."
    />}
    defaultOptions={{ ...DEFAULT_SHEET, paper: "document", edges: true }}
    reorderable={false}
    actionLabel={() => "Convert to PDF"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <SheetControls o={o} set={set} id="wtp" documentPaper />
        <CheckOption label="Print the document's header and footer on every page" checked={o.edges} onChange={(edges) => set({ ...o, edges })} />
      </div>
    )}
  />
);

export default WordToPdfTool;
