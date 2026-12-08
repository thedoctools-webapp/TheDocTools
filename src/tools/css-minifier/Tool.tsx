import { Minimize2 } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function CssMinifierTool() {
  return (
    <TextToolShell
      config={config}
      icon={Minimize2}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Minify CSS"
      specs={{ input: "CSS", output: "Minified CSS", maxSize: "1 MB" }}
    />
  );
}
