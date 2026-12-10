import { Thermometer } from "lucide-react";
import UnitConverterTool from "../shared/UnitConverterTool";
import config from "./tool.config";

export default function TemperatureConverterTool() {
  return <UnitConverterTool config={config} icon={Thermometer} colorClass="bg-role-productivity" kind="temperature" />;
}
