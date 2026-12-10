import { HardDrive } from "lucide-react";
import UnitConverterTool from "../shared/UnitConverterTool";
import config from "./tool.config";

export default function DataStorageConverterTool() {
  return <UnitConverterTool config={config} icon={HardDrive} colorClass="bg-role-productivity" kind="data" />;
}
