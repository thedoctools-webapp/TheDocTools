import { Link } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JsonToQueryStringTool() {
  return (
    <TextToolShell
      config={config}
      icon={Link}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      actionLabel="Convert to query string"
      specs={{ input: "JSON object", output: "URL query string", maxSize: "1 MB" }}
    />
  );
}
