import { Link } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_TEXT_TO_SLUG_OPTIONS, type TextToSlugOptions } from "./engine";

export default function TextToSlugTool() {
  return (
    <TextToolShell<TextToSlugOptions>
      config={config}
      icon={Link}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_TEXT_TO_SLUG_OPTIONS}
      actionLabel="Generate slug"
      renderOptions={(options, setOptions) => (
        <CheckOption label="Keep letters of other languages" checked={options.keepUnicode} onChange={(keepUnicode) => setOptions({ keepUnicode })} />
      )}
      specs={{ input: "Text", output: "URL slugs", maxSize: "1 MB" }}
    />
  );
}
