import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function UnicodeEscapeTool() {
  return (
    <TextToolShell
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Escape"
      specs={{ input: "Text", output: "Unicode escapes", maxSize: "1 MB" }}
    />
  );
}