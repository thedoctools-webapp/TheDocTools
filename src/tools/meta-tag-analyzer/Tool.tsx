import { Search } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function MetaTagAnalyzerTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={Search}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Analyze tags"
      specs={{ input: "HTML source", output: "Tag report", maxSize: "1 MB" }}
    />
  );
}
