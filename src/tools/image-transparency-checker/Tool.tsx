import { Eye } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";

const ImageTransparencyCheckerTool = () => (
  <ToolShell<Record<string, never>>
    config={config}
    icon={Eye}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "Check transparency"}
  />
);

export default ImageTransparencyCheckerTool;
