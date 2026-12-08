import { Layers } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function JsonFlattenTool() {
  return (
    <TextToolShell
      config={config}
      icon={Layers}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      actionLabel="Flatten JSON"
      specs={{ input: "JSON object", output: "Flattened JSON", maxSize: "1 MB" }}
    />
  );
}
