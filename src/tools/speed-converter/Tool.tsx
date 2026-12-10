import { Gauge } from "lucide-react";
import UnitConverterTool from "../shared/UnitConverterTool";
import config from "./tool.config";

export default function SpeedConverterTool() {
  return <UnitConverterTool config={config} icon={Gauge} colorClass="bg-role-productivity" kind="speed" />;
}
