import { FileCheck } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function YamlValidatorTool() {
  return (
    <TextToolShell
      config={config}
      icon={FileCheck}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      actionLabel="Validate YAML"
      specs={{ input: "YAML", output: "Validation report", maxSize: "1 MB" }}
    />
  );
}
