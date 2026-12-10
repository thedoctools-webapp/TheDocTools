import { Ruler } from "lucide-react";
import UnitConverterTool from "../shared/UnitConverterTool";
import config from "./tool.config";

export default function LengthConverterTool() {
  return <UnitConverterTool config={config} icon={Ruler} colorClass="bg-role-productivity" kind="length" />;
}
