import { HarmonyTool } from "../color-harmony-generator/Tool";
import { DEFAULT_HARMONY_OPTIONS } from "../color-harmony-generator/engine";
import config from "./tool.config";

export default function ColorPaletteGeneratorTool() {
  return <HarmonyTool config={config} defaults={{ ...DEFAULT_HARMONY_OPTIONS, harmony: "analogous" }} actionLabel="Create palette" />;
}
