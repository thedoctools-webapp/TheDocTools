import { Loader } from "lucide-react";
import { ColorField, ColorResult } from "../shared/ColorControls";
import { ChoiceButtons, NumberField } from "../shared/TextOptionControls";
import TextToolShell from "../text/TextToolShell";
import config from "./tool.config";
import { DEFAULT_CSS_LOADER_OPTIONS, type CssLoaderOptions } from "./engine";

export default function CssLoaderGeneratorTool() {
  return (
    <TextToolShell<CssLoaderOptions>
      config={config}
      icon={Loader}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_CSS_LOADER_OPTIONS}
      actionLabel="Generate loader"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <ColorField id="loader-color" label="Loader colour" value={options.color} onChange={(color) => setOptions({ ...options, color })} />
            <NumberField id="loader-size" label="Size in px" value={options.size} min={8} max={400} onChange={(size) => setOptions({ ...options, size })} />
          </div>
          <ChoiceButtons label="Loader type" value={options.kind} choices={[["spinner", "Spinner"], ["dots", "Dots"]]} onChange={(kind) => setOptions({ ...options, kind })} />
        </div>
      )}
      renderResult={(output) => <ColorResult output={output} />}
      specs={{ input: "Settings", output: "Code" }}
    />
  );
}
