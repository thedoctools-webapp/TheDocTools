import CompressionTool from "../shared/CompressionTool";
import config from "./tool.config";

export default function CompressImagesPdfTool() {
  return <CompressionTool config={config} loadEngine={() => import("./engine")} defaultPreset="balanced" />;
}