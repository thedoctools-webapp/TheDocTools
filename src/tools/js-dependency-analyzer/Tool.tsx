import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JsDependencyAnalyzerTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={Code}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Analyze imports"
      specs={{ input: "JavaScript", output: "Import list", maxSize: "1 MB" }}
    />
  );
}
