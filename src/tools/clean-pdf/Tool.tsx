import { Sparkles } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import CleanOptionsPanel from "../shared/CleanOptionsPanel";
import config from "./tool.config";
import type { CleanOptions } from "./engine";

const CleanPdfTool = () => (
  <ToolShell<CleanOptions>
    config={config}
    icon={Sparkles}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ details: true, scripts: true, attachments: false, comments: false }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Clean ${n} PDFs` : "Clean PDF")}
    renderOptions={(o, set) => <CleanOptionsPanel o={o} set={set} idPrefix="clean" />}
  />
);

export default CleanPdfTool;
