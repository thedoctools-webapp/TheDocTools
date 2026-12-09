import { Ruler } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function SentenceComplexityTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={Ruler}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Analyze sentences"
      specs={{ input: "Text", output: "Readability report", maxSize: "1 MB" }}
    />
  );
}
