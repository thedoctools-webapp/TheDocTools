import { Repeat } from "lucide-react";
import UnitConverterTool from "../shared/UnitConverterTool";
import config from "./tool.config";

export default function GeneralUnitConverterTool() {
  return <UnitConverterTool config={config} icon={Repeat} colorClass="bg-role-productivity" kind="length" chooseKind />;
}
