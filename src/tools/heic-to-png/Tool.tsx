import { Image } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { Options } from "./engine";

const HeicToPngTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Image}
    colorClass="bg-role-image"
    loadEngine={() => import("./engine")}
    defaultOptions={{ quality: 92, background: "#ffffff" }}
    reorderable={false}
    actionLabel={(n) => (n > 1 ? `Convert ${n} photos` : "Convert to PNG")}
  />
);

export default HeicToPngTool;
