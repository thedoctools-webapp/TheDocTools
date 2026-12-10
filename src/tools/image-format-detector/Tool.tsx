import { Search } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";

const ImageFormatDetectorTool = () => (
  <ToolShell<Record<string, never>>
    config={config}
    icon={Search}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "Detect format"}
  />
);

export default ImageFormatDetectorTool;
