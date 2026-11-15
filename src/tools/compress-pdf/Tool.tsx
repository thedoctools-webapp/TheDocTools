import CompressionTool from "../shared/CompressionTool";
import config from "./tool.config";

export default function CompressPdfTool() {
  return <CompressionTool config={config} loadEngine={() => import("./engine")} defaultPreset="balanced" />;
}