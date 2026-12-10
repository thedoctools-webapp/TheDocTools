import { Scale } from "lucide-react";
import UnitConverterTool from "../shared/UnitConverterTool";
import config from "./tool.config";

export default function WeightConverterTool() {
  return <UnitConverterTool config={config} icon={Scale} colorClass="bg-role-productivity" kind="weight" />;
}
