import { Highlighter } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { MarkOptionsPanel } from "../shared/MarkOptionsPanel";
import config from "./tool.config";
import type { MarkOptions } from "./engine";

// Colours written into the user's PDF, not app theme colours.
const SWATCHES = [{ hex: "#ffeb3b", label: "Yellow" }, { hex: "#8bf08b", label: "Green" }, { hex: "#7fd3ff", label: "Blue" }, { hex: "#ff9ed2", label: "Pink" }, { hex: "#ffb74d", label: "Orange" }];

const HighlightPdfTool = () => (
  <ToolShell<MarkOptions>
    config={config}
    icon={Highlighter}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ query: "", matchCase: false, wholeWord: false, color: "#ffeb3b", pages: "all" }}
    reorderable={false}
    actionLabel={() => "Highlight"}
    renderOptions={(o, set) => <MarkOptionsPanel o={o} set={set} swatches={SWATCHES} idPrefix="highlight-pdf" />}
  />
);

export default HighlightPdfTool;
