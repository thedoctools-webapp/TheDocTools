import { Hash } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function UuidValidatorTool() {
  return (
    <TextToolShell
      config={config}
      icon={Hash}
      colorClass="bg-role-security"
      loadEngine={() => import("./engine")}
      actionLabel="Check UUID"
      specs={{ input: "UUIDs, one per line", output: "Report" }}
    />
  );
}
