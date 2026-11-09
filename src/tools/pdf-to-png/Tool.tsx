import { Image } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import RenderOptionsPanel from "../shared/RenderOptionsPanel";
import config from "./tool.config";
import type { RenderPagesOptions } from "./engine";

const PdfToPngTool = () => (
  <ToolShell<RenderPagesOptions>
    config={config}
    icon={Image}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pages: "all", range: "", format: "png", dpi: 150, quality: 1 }}
    reorderable={false}
    actionLabel={() => "Save as PNG"}
    renderOptions={(options, setOptions) => <RenderOptionsPanel o={options} set={setOptions} mode="page" />}
  />
);

export default PdfToPngTool;
