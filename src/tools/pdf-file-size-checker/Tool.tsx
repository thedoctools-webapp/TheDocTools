import { FileCheck } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { FileSizeOptions } from "./engine";

const PdfFileSizeCheckerTool = () => (
  <ToolShell<FileSizeOptions>
    config={config}
    icon={FileCheck}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "Check size"}
  />
);

export default PdfFileSizeCheckerTool;
