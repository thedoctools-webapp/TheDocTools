import { Trash2 } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import CleanOptionsPanel from "../shared/CleanOptionsPanel";
import config from "./tool.config";
import type { CleanOptions } from "./engine";

const RemoveUnusedObjectsTool = () => (
  <ToolShell<CleanOptions>
    config={config}
    icon={Trash2}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ details: false, scripts: false, attachments: false, comments: false }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Optimize ${n} PDFs` : "Remove unused objects")}
    renderOptions={(o, set) => <CleanOptionsPanel o={o} set={set} idPrefix="unused" />}
  />
);

export default RemoveUnusedObjectsTool;
