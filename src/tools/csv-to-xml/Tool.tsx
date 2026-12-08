import { FileSpreadsheet } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";

export default function CsvToXmlTool() {
  return (
    <TextToolShell
      config={config}
      icon={FileSpreadsheet}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      actionLabel="Convert to XML"
      specs={{ input: "CSV with a header row", output: "XML records", maxSize: "1 MB" }}
    />
  );
}
