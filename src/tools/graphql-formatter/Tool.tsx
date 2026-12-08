import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function GraphqlFormatterTool() {
  return (
    <TextToolShell
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Format GraphQL"
      specs={{ input: "GraphQL", output: "Formatted GraphQL", maxSize: "1 MB" }}
    />
  );
}
