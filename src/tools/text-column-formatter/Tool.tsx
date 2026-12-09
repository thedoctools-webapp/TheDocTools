import { AlignLeft } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_COLUMN_FORMATTER_OPTIONS, type ColumnFormatterOptions, type ColumnSeparator } from "./engine";

const SEPARATORS: ReadonlyArray<readonly [ColumnSeparator, string]> = [["comma", "Comma separated"], ["tab", "Tab separated"]];

export default function TextColumnFormatterTool() {
  return (
    <TextToolShell<ColumnFormatterOptions>
      config={config}
      icon={AlignLeft}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_COLUMN_FORMATTER_OPTIONS}
      actionLabel="Format columns"
      renderOptions={(options, setOptions) => (
        <ChoiceButtons label="Separator" value={options.separator} choices={SEPARATORS} onChange={(separator) => setOptions({ separator })} />
      )}
      specs={{ input: "Comma or tab separated text", output: "Aligned text", maxSize: "1 MB" }}
    />
  );
}
