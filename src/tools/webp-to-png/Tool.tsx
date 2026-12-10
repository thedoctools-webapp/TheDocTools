import { Image } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { Options } from "./engine";

const WebpToPngTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Image}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ quality: 92, background: "#ffffff" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Convert ${n} pictures` : "Convert to PNG")}
  />
);

export default WebpToPngTool;
