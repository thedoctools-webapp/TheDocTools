import { Strikethrough } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { MarkOptionsPanel } from "../shared/MarkOptionsPanel";
import config from "./tool.config";
import type { MarkOptions } from "./engine";

// Colours written into the user's PDF, not app theme colours.
const SWATCHES = [{ hex: "#e53935", label: "Red" }, { hex: "#111111", label: "Black" }, { hex: "#1e63d6", label: "Blue" }];

const StrikethroughPdfTextTool = () => (
  <ToolShell<MarkOptions>
    config={config}
    icon={Strikethrough}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ query: "", matchCase: false, wholeWord: false, color: "#e53935", pages: "all" }}
    reorderable={false}
    actionLabel={() => "Strike through"}
    renderOptions={(o, set) => <MarkOptionsPanel o={o} set={set} swatches={SWATCHES} idPrefix="strikethrough-pdf-text" />}
  />
);

export default StrikethroughPdfTextTool;
