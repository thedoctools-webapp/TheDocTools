import { Globe } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function UrlParserTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={Globe}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Parse URL"
      specs={{ input: "One web address", output: "List of parts", maxSize: "1 MB" }}
    />
  );
}
