import { Clock } from "lucide-react";
import UnitConverterTool from "../shared/UnitConverterTool";
import config from "./tool.config";

export default function TimeConverterTool() {
  return <UnitConverterTool config={config} icon={Clock} colorClass="bg-role-productivity" kind="time" />;
}
