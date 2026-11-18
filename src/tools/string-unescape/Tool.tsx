import { Unlock } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function StringUnescapeTool() {
  return (
    <TextToolShell
      config={config}
      icon={Unlock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Unescape"
      specs={{ input: "Escaped text", output: "Raw text", maxSize: "1 MB" }}
    />
  );
}