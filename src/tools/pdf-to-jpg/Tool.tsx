import { FileImage } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import RenderOptionsPanel from "../shared/RenderOptionsPanel";
import config from "./tool.config";
import type { RenderPagesOptions } from "./engine";

const PdfToJpgTool = () => (
  <ToolShell<RenderPagesOptions>
    config={config}
    icon={FileImage}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pages: "all", range: "", format: "jpg", dpi: 150, quality: 0.9 }}
    reorderable={false}
    actionLabel={() => "Save as JPG"}
    renderOptions={(options, setOptions) => <RenderOptionsPanel o={options} set={setOptions} mode="page" />}
  />
);

export default PdfToJpgTool;
