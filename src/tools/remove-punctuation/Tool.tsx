import { Eraser } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_REMOVE_PUNCTUATION_OPTIONS, type RemovePunctuationOptions } from "./engine";

export default function RemovePunctuationTool() {
  return (
    <TextToolShell<RemovePunctuationOptions>
      config={config}
      icon={Eraser}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_REMOVE_PUNCTUATION_OPTIONS}
      actionLabel="Remove punctuation"
      renderOptions={(options, setOptions) => (
        <div className="flex flex-wrap gap-x-6" role="group" aria-label="What to keep">
          <CheckOption label="Keep apostrophes and hyphens inside words" checked={options.keepInWord} onChange={(keepInWord) => setOptions({ ...options, keepInWord })} />
          <CheckOption label="Also remove symbols ($ + = ^)" checked={options.removeSymbols} onChange={(removeSymbols) => setOptions({ ...options, removeSymbols })} />
        </div>
      )}
      specs={{ input: "Text", output: "Text", maxSize: "1 MB" }}
    />
  );
}
