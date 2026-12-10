import { Info } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";

const ImageMetadataViewerTool = () => (
  <ToolShell<Record<string, never>>
    config={config}
    icon={Info}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "View metadata"}
  />
);

export default ImageMetadataViewerTool;
