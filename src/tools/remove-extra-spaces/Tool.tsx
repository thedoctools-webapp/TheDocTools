import { Eraser } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function RemoveExtraSpacesTool() {
  return (
    <TextToolShell<Record<string, never>>
      config={config}
      icon={Eraser}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={{}}
      actionLabel="Clean text"
      specs={{ input: "Text", output: "Cleaned text", maxSize: "1 MB" }}
    />
  );
}