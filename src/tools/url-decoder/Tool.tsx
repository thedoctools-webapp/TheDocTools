import { Globe } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function UrlDecoderTool() {
  return (
    <TextToolShell
      config={config}
      icon={Globe}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Decode URL"
      specs={{ input: "Percent-encoded text", output: "Text", maxSize: "1 MB" }}
    />
  );
}