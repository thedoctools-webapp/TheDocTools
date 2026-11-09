import { Layers } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { StructureOptions } from "./engine";

const PdfStructureViewerTool = () => (
  <ToolShell<StructureOptions>
    config={config}
    icon={Layers}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "View structure"}
  />
);

export default PdfStructureViewerTool;
