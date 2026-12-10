import { Square } from "lucide-react";
import UnitConverterTool from "../shared/UnitConverterTool";
import config from "./tool.config";

export default function AreaConverterTool() {
  return <UnitConverterTool config={config} icon={Square} colorClass="bg-role-productivity" kind="area" />;
}
