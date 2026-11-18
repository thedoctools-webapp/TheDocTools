import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function StringEscapeTool() {
  return (
    <TextToolShell
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Escape"
      specs={{ input: "Raw text", output: "Escaped string", maxSize: "1 MB" }}
    />
  );
}