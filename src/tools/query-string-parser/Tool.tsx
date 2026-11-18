import { Link } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function QueryStringParserTool() {
  return (
    <TextToolShell
      config={config}
      icon={Link}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Parse query string"
      specs={{ input: "URL or query string", output: "JSON", maxSize: "1 MB" }}
    />
  );
}
