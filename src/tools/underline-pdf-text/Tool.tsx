import { Underline } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { MarkOptionsPanel } from "../shared/MarkOptionsPanel";
import config from "./tool.config";
import type { MarkOptions } from "./engine";

// Colours written into the user's PDF, not app theme colours.
const SWATCHES = [{ hex: "#1e63d6", label: "Blue" }, { hex: "#e53935", label: "Red" }, { hex: "#2e7d32", label: "Green" }, { hex: "#111111", label: "Black" }];

const UnderlinePdfTextTool = () => (
  <ToolShell<MarkOptions>
    config={config}
    icon={Underline}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ query: "", matchCase: false, wholeWord: false, color: "#1e63d6", pages: "all" }}
    reorderable={false}
    actionLabel={() => "Underline"}
    renderOptions={(o, set) => <MarkOptionsPanel o={o} set={set} swatches={SWATCHES} idPrefix="underline-pdf-text" />}
  />
);

export default UnderlinePdfTextTool;
