import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function EnvToJsonTool() {
  return (
    <TextToolShell
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Convert to JSON"
      specs={{ input: ".env text", output: "Formatted JSON", maxSize: "1 MB" }}
    />
  );
}
