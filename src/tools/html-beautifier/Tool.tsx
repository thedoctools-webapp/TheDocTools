import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import type { HtmlBeautifyOptions } from "./engine";
import config from "./tool.config";

export default function HtmlBeautifierTool() {
  return (
    <TextToolShell<HtmlBeautifyOptions>
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ indent: "2" }}
      actionLabel="Format HTML"
      renderOptions={(options, setOptions) => (
        <ChoiceButtons label="Indent size" value={options.indent} choices={[["2", "2 spaces"], ["4", "4 spaces"], ["tab", "Tabs"]] as const} onChange={(indent) => setOptions({ indent })} />
      )}
      specs={{ input: "HTML", output: "Formatted HTML", maxSize: "1 MB" }}
    />
  );
}
