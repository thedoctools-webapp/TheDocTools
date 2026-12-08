import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function YamlToJsonTool() {
  return (
    <TextToolShell
      config={config}
      icon={Code}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      actionLabel="Convert to JSON"
      specs={{ input: "YAML", output: "Formatted JSON", maxSize: "1 MB" }}
    />
  );
}
