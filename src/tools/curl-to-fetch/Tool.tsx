import { Terminal } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function CurlToFetchTool() {
  return (
    <TextToolShell
      config={config}
      icon={Terminal}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Convert to fetch"
      specs={{ input: "cURL command", output: "fetch() code", maxSize: "1 MB" }}
    />
  );
}
