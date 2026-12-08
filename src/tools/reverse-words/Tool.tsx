import { Repeat } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function ReverseWordsTool() {
  return (
    <TextToolShell
      config={config}
      icon={Repeat}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      actionLabel="Reverse words"
      specs={{ input: "Text", output: "Text", maxSize: "1 MB" }}
    />
  );
}
