import { Unlock } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function Base64DecoderTool() {
  return (
    <TextToolShell
      config={config}
      icon={Unlock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Decode Base64"
      specs={{ input: "Base64 text", output: "UTF-8 text", maxSize: "1 MB" }}
    />
  );
}
