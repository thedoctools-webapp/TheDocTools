import { FileInput } from "lucide-react";
import ToolShell from "../shell/ToolShell";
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
    defaultOptions={{ ...DEFAULT_SHEET }}
    reorderable={false}
    actionLabel={() => "Convert to PDF"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <SheetControls o={o} set={set} id="wtp" />
        <p className="text-sm text-muted-foreground">Text, headings, lists, bold and italic are carried over. Fonts, colours, pictures and the page layout are not.</p>
      </div>
    )}
  />
);

export default WordToPdfTool;
