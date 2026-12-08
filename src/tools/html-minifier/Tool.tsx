import { Minimize2 } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import type { HtmlMinifyOptions } from "./engine";
import config from "./tool.config";

export default function HtmlMinifierTool() {
  return (
    <TextToolShell<HtmlMinifyOptions>
      config={config}
      icon={Minimize2}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ removeComments: true }}
      actionLabel="Minify HTML"
      renderOptions={(options, setOptions) => (
        <CheckOption label="Remove comments" checked={options.removeComments} onChange={(removeComments) => setOptions({ removeComments })} />
      )}
      specs={{ input: "HTML", output: "Minified HTML", maxSize: "1 MB" }}
    />
  );
}
