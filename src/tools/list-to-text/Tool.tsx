import { ListMinus } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function ListToTextTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={ListMinus}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Convert to plain text"
      specs={{ input: "Bulleted, numbered, or HTML list", output: "Plain text", maxSize: "1 MB" }}
    />
  );
}