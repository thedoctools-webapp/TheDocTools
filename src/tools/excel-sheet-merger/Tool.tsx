import { Merge } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";

const ExcelSheetMergerTool = () => (
  <ToolShell<Record<string, never>>
    config={config}
    icon={Merge}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={true}
    actionLabel={(n) => (n > 1 ? `Merge ${n} workbooks` : "Merge workbooks")}
  />
);

export default ExcelSheetMergerTool;
