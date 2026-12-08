import { Hash } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function CsvRowCounterTool() {
  return (
    <TextToolShell
      config={config}
      icon={Hash}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      actionLabel="Count rows"
      specs={{ input: "CSV", output: "Count report", maxSize: "1 MB" }}
    />
  );
}
