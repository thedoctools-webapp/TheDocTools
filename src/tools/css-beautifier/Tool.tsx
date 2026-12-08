import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import type { CssBeautifyOptions } from "./engine";
import config from "./tool.config";

export default function CssBeautifierTool() {
  return (
    <TextToolShell<CssBeautifyOptions>
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ indent: "2" }}
      actionLabel="Format CSS"
      renderOptions={(options, setOptions) => (
        <ChoiceButtons label="Indent size" value={options.indent} choices={[["2", "2 spaces"], ["4", "4 spaces"], ["tab", "Tabs"]] as const} onChange={(indent) => setOptions({ indent })} />
      )}
      specs={{ input: "CSS", output: "Formatted CSS", maxSize: "1 MB" }}
    />
  );
}
