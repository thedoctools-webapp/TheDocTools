import { Files } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import RenderOptionsPanel from "../shared/RenderOptionsPanel";
import config from "./tool.config";
import type { RenderPagesOptions } from "./engine";

const BatchPdfConverterTool = () => (
  <ToolShell<RenderPagesOptions>
    config={config}
    icon={Files}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pages: "all", range: "", format: "jpg", dpi: 150, quality: 0.9 }}
    reorderable={false}
    actionLabel={(count) => (count > 1 ? `Convert all ${count} PDFs` : "Convert all")}
    renderOptions={(options, setOptions) => <RenderOptionsPanel o={options} set={setOptions} mode="batch" />}
  />
);

export default BatchPdfConverterTool;
