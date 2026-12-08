import { AlignLeft } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function CsvFormatterTool() {
  return (
    <TextToolShell
      config={config}
      icon={AlignLeft}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      actionLabel="Format CSV"
      specs={{ input: "CSV", output: "Aligned columns", maxSize: "1 MB" }}
    />
  );
}
