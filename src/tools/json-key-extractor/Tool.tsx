import { Key } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JsonKeyExtractorTool() {
  return (
    <TextToolShell
      config={config}
      icon={Key}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      actionLabel="Extract keys"
      specs={{ input: "JSON object", output: "Key paths, one per line", maxSize: "1 MB" }}
    />
  );
}
