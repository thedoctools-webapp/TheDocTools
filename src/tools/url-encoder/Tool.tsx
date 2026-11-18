import { Globe } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function UrlEncoderTool() {
  return (
    <TextToolShell
      config={config}
      icon={Globe}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Encode URL"
      specs={{ input: "Text", output: "Percent-encoded text", maxSize: "1 MB" }}
    />
  );
}