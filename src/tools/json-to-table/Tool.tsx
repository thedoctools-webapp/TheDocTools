import { Table } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_JSON_TABLE_OPTIONS, type JsonTableOptions, type TableFormat } from "./engine";

export default function JsonToTableTool() {
  return (
    <TextToolShell<JsonTableOptions>
      config={config}
      icon={Table}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_JSON_TABLE_OPTIONS}
      actionLabel="Convert to table"
      renderOptions={(options, setOptions) => (
        <ChoiceButtons<TableFormat> label="Table format" value={options.format} choices={[["text", "Plain text"], ["markdown", "Markdown"], ["html", "HTML"]]} onChange={(format) => setOptions({ ...options, format })} />
      )}
      specs={{ input: "JSON list of objects", output: "Text, Markdown or HTML table", maxSize: "1 MB" }}
    />
  );
}
