import ToolShell from "../shell/ToolShell";
import MaskPdfRegionsPanel from "../shared/MaskPdfRegionsPanel";
import config from "./tool.config";
import { Replace } from "lucide-react";
import type { ReplaceTextPdfOptions } from "./engine";

export default function ReplaceTextPdfTool() {
  return (
    <ToolShell<ReplaceTextPdfOptions> config={config} icon={Replace} colorClass="bg-role-document" loadEngine={() => import("./engine")} defaultOptions={{ regions: [{ page: 1, x: 0, y: 0, width: 144, height: 36, replacementText: "", fontSize: 12 }] }} reorderable={false} actionLabel={() => "Cover text and add replacements"} renderOptions={(current, setOptions, files) => files[0] ? <MaskPdfRegionsPanel file={files[0]} options={current} setOptions={setOptions} noun="text replacement" replacement /> : null} />
  );
}