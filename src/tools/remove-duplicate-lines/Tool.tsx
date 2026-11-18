import { Copy } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function RemoveDuplicateLinesTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={Copy}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Remove duplicates"
      specs={{ input: "Text lines", output: "Unique lines", maxSize: "1 MB" }}
    />
  );
}