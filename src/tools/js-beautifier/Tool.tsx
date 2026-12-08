import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import type { JsBeautifyOptions } from "./engine";
import config from "./tool.config";

export default function JsBeautifierTool() {
  return (
    <TextToolShell<JsBeautifyOptions>
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ indent: "2" }}
      actionLabel="Format JavaScript"
      renderOptions={(options, setOptions) => (
        <ChoiceButtons label="Indent size" value={options.indent} choices={[["2", "2 spaces"], ["4", "4 spaces"]] as const} onChange={(indent) => setOptions({ indent })} />
      )}
      specs={{ input: "JavaScript", output: "Formatted JavaScript", maxSize: "1 MB" }}
    />
  );
}
