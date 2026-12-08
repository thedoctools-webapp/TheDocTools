import { Lock } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JsObfuscatorTool() {
  return (
    <TextToolShell
      config={config}
      icon={Lock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Obfuscate"
      specs={{ input: "JavaScript", output: "Obfuscated JavaScript", maxSize: "1 MB" }}
    />
  );
}
