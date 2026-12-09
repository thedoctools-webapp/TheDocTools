import { FileText } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_LOG_OPTIONS, type LogFilter, type LogOptions } from "./engine";

export default function LogFileFormatterTool() {
  return (
    <TextToolShell<LogOptions>
      config={config}
      icon={FileText}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_LOG_OPTIONS}
      actionLabel="Format log"
      renderOptions={(options, setOptions) => (
        <ChoiceButtons<LogFilter> label="Levels to show" value={options.show} choices={[["all", "All levels"], ["warn", "Warnings and errors"], ["error", "Errors only"]]} onChange={(show) => setOptions({ ...options, show })} />
      )}
      specs={{ input: "Log lines", output: "Aligned text", maxSize: "1 MB" }}
    />
  );
}
