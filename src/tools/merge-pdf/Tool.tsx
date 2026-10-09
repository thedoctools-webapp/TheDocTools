import { Combine } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { MergeOptions } from "./engine";

const MergePdfTool = () => (
  <ToolShell<MergeOptions>
    config={config}
    icon={Combine}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    actionLabel={(n) => `Merge ${n} PDFs`}
  />
);

export default MergePdfTool;
