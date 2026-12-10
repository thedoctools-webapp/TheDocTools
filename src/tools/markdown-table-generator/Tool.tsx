import { Table } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_OPTIONS, type MarkdownTableOptions, type TableAlign, type TableSeparator } from "./engine";

export default function MarkdownTableGeneratorTool() {
  return (
    <TextToolShell<MarkdownTableOptions>
      config={config}
      icon={Table}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_OPTIONS}
      actionLabel="Build table"
      renderOptions={(options, setOptions) => (
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <ChoiceRow<TableSeparator> label="Columns are separated by" value={options.separator} choices={[["comma", "Comma"], ["tab", "Tab"], ["semicolon", "Semicolon"], ["pipe", "| character"]]} onChange={(separator) => setOptions({ ...options, separator })} />
            <ChoiceRow<TableAlign> label="Column alignment" value={options.align} choices={[["none", "Not set"], ["left", "Left"], ["center", "Centre"], ["right", "Right"]]} onChange={(align) => setOptions({ ...options, align })} />
          </div>
          <CheckOption label="Pad cells so the columns line up in the Markdown source" checked={options.pad} onChange={(pad) => setOptions({ ...options, pad })} />
        </div>
      )}
      specs={{ input: "CSV or separated text", output: "Markdown table" }}
    />
  );
}
