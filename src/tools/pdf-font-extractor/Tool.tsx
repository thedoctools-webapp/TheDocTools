import { Type } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { FontOptions } from "./engine";

const PdfFontExtractorTool = () => (
  <ToolShell<FontOptions>
    config={config}
    icon={Type}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "List fonts"}
  />
);

export default PdfFontExtractorTool;
