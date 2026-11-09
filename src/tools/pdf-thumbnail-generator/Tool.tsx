import { GalleryThumbnails } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import RenderOptionsPanel from "../shared/RenderOptionsPanel";
import config from "./tool.config";
import type { RenderPagesOptions } from "./engine";

const PdfThumbnailGeneratorTool = () => (
  <ToolShell<RenderPagesOptions>
    config={config}
    icon={GalleryThumbnails}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pages: "all", range: "", format: "jpg", dpi: 72, width: 256, quality: 0.85 }}
    reorderable={false}
    actionLabel={() => "Make previews"}
    renderOptions={(options, setOptions) => <RenderOptionsPanel o={options} set={setOptions} mode="thumb" />}
  />
);

export default PdfThumbnailGeneratorTool;
