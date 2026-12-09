import { Globe } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceButtons } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_HEADER_OPTIONS, type HeaderFormat, type HeaderOptions } from "./engine";

export default function HttpHeaderParserTool() {
  return (
    <TextToolShell<HeaderOptions>
      config={config}
      icon={Globe}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_HEADER_OPTIONS}
      actionLabel="Parse headers"
      renderOptions={(options, setOptions) => (
        <ChoiceButtons<HeaderFormat> label="Result format" value={options.format} choices={[["list", "List"], ["json", "JSON"]]} onChange={(format) => setOptions({ ...options, format })} />
      )}
      specs={{ input: "Raw HTTP headers", output: "List or JSON", maxSize: "1 MB" }}
    />
  );
}
