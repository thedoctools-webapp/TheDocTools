import { BarChart3 } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_WORD_FREQUENCY_OPTIONS, type WordFrequencyOptions } from "./engine";

export default function WordFrequencyAnalyzerTool() {
  return (
    <TextToolShell<WordFrequencyOptions>
      config={config}
      icon={BarChart3}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_WORD_FREQUENCY_OPTIONS}
      actionLabel="Count words"
      renderOptions={(options, setOptions) => (
        <div className="flex flex-wrap gap-x-6" role="group" aria-label="Counting settings">
          <CheckOption label="Case sensitive" checked={options.caseSensitive} onChange={(caseSensitive) => setOptions({ ...options, caseSensitive })} />
          <CheckOption label="Include numbers" checked={options.includeNumbers} onChange={(includeNumbers) => setOptions({ ...options, includeNumbers })} />
        </div>
      )}
      specs={{ input: "Text", output: "CSV word list", maxSize: "1 MB" }}
    />
  );
}
