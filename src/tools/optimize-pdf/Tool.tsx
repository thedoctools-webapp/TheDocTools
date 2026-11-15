import CompressionTool from "../shared/CompressionTool";
import config from "./tool.config";

export default function OptimizePdfTool() {
  return <CompressionTool config={config} loadEngine={() => import("./engine")} defaultPreset="web" />;
}