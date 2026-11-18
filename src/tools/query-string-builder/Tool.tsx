import { Link } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function QueryStringBuilderTool() {
  return (
    <TextToolShell
      config={config}
      icon={Link}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Build query string"
      specs={{ input: "JSON object", output: "Query string", maxSize: "1 MB" }}
    />
  );
}
