import { ListFilter } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";

const ExcelFormulaExtractorTool = () => (
  <ToolShell<Record<string, never>>
    config={config}
    icon={ListFilter}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "List formulas"}
  />
);

export default ExcelFormulaExtractorTool;
