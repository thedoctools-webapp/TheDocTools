import { Unlock } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JsDeobfuscatorTool() {
  return (
    <TextToolShell
      config={config}
      icon={Unlock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Deobfuscate"
      specs={{ input: "JavaScript", output: "Readable JavaScript", maxSize: "1 MB" }}
    />
  );
}
