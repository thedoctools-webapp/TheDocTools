import { EyeOff } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import CleanOptionsPanel from "../shared/CleanOptionsPanel";
import config from "./tool.config";
import type { CleanOptions } from "./engine";

const RemoveHiddenDataTool = () => (
  <ToolShell<CleanOptions>
    config={config}
    icon={EyeOff}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ details: true, scripts: true, attachments: true, comments: true }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Remove hidden data from ${n} PDFs` : "Remove hidden data")}
    renderOptions={(o, set) => <CleanOptionsPanel o={o} set={set} idPrefix="hidden" />}
  />
);

export default RemoveHiddenDataTool;
