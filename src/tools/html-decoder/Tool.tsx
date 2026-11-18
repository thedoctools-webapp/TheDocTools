import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function HtmlDecoderTool() {
  return (
    <TextToolShell
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Decode HTML"
      safetyNotice="Only entities are converted. Pasted markup is never rendered or run."
      specs={{ input: "Text with HTML entities", output: "Plain text", maxSize: "1 MB" }}
    />
  );
}
