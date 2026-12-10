import { Split } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const ExcelSheetSplitterTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Split}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{ skipHidden: false }}
    reorderable={false}
    actionLabel={() => "Split sheets"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <CheckOption label="Leave out hidden sheets" checked={o.skipHidden} onChange={(skipHidden) => set({ ...o, skipHidden })} />
      </div>
    )}
  />
);

export default ExcelSheetSplitterTool;
