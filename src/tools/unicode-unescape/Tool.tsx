import { Unlock } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function UnicodeUnescapeTool() {
  return (
    <TextToolShell
      config={config}
      icon={Unlock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Unescape"
      specs={{ input: "Unicode escapes", output: "Text", maxSize: "1 MB" }}
    />
  );
}