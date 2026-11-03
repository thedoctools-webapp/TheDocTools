import { Ruler } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { PageSizeOptions } from "./engine";

const PdfPageSizeCheckerTool = () => (
  <ToolShell<PageSizeOptions>
    config={config}
    icon={Ruler}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "Check sizes"}
  />
);

export default PdfPageSizeCheckerTool;
