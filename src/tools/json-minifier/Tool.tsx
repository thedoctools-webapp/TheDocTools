import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JsonMinifierTool() {
  return (
    <TextToolShell
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Minify JSON"
    />
  );
}