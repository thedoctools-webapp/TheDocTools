import { Eraser } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import MaskPdfRegionsPanel from "../shared/MaskPdfRegionsPanel";
import config from "./tool.config";
import type { MaskPdfRegionsOptions } from "./engine";

export default function RemoveBackgroundPdfTool() {
  return (
    <ToolShell<MaskPdfRegionsOptions> config={config} icon={Eraser} colorClass="bg-role-document" loadEngine={() => import("./engine")} defaultOptions={{ regions: [] }} reorderable={false} actionLabel={() => "Cover selected areas"} renderOptions={(current, setOptions, files) => files[0] ? <MaskPdfRegionsPanel file={files[0]} options={current} setOptions={setOptions} noun="background" /> : null} />
  );
}