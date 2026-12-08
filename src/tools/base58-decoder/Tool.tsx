import { Unlock } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function Base58DecoderTool() {
  return (
    <TextToolShell
      config={config}
      icon={Unlock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Decode Base58"
      specs={{ input: "Base58", output: "Text", maxSize: "1 MB" }}
    />
  );
}
