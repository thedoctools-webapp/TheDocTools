import { Type } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_TITLE_CASE_OPTIONS, type TitleCaseOptions } from "./engine";

export default function TitleCaseConverterTool() {
  return (
    <TextToolShell<TitleCaseOptions>
      config={config}
      icon={Type}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_TITLE_CASE_OPTIONS}
      actionLabel="Convert to title case"
      renderOptions={(options, setOptions) => (
        <CheckOption label="Keep words that already contain capitals (iPhone, NASA)" checked={options.keepCapitals} onChange={(keepCapitals) => setOptions({ keepCapitals })} />
      )}
      specs={{ input: "Text", output: "Text", maxSize: "1 MB" }}
    />
  );
}
