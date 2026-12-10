import { Eraser } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";

const RemoveImageMetadataTool = () => (
  <ToolShell<Record<string, never>>
    config={config}
    icon={Eraser}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Remove metadata from ${n} pictures` : "Remove metadata")}
  />
);

export default RemoveImageMetadataTool;
