import { ShieldCheck } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { AccessibilityOptions } from "./engine";

const PdfAccessibilityCheckerTool = () => (
  <ToolShell<AccessibilityOptions>
    config={config}
    icon={ShieldCheck}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "Check accessibility"}
  />
);

export default PdfAccessibilityCheckerTool;
