import { Minimize2 } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import type { JsMinifyOptions } from "./engine";
import config from "./tool.config";

export default function JsMinifierTool() {
  return (
    <TextToolShell<JsMinifyOptions>
      config={config}
      icon={Minimize2}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ shorten: false }}
      actionLabel="Minify JavaScript"
      renderOptions={(options, setOptions) => (
        <CheckOption label="Also shorten local names and simplify code" checked={options.shorten} onChange={(shorten) => setOptions({ shorten })} />
      )}
      specs={{ input: "JavaScript", output: "Minified JavaScript", maxSize: "1 MB" }}
    />
  );
}
