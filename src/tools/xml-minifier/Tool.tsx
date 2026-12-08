import { Minimize2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import TextToolShell from "../text/TextToolShell";
import type { XmlMinifyOptions } from "./engine";
import config from "./tool.config";

export default function XmlMinifierTool() {
  return (
    <TextToolShell<XmlMinifyOptions>
      config={config}
      icon={Minimize2}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      defaultOptions={{ removeComments: false }}
      actionLabel="Minify XML"
      renderOptions={(options, setOptions) => (
        <label className="flex min-h-11 items-center gap-3 text-sm text-foreground">
          <Checkbox checked={options.removeComments} onCheckedChange={(checked) => setOptions({ removeComments: checked === true })} />
          Remove comments
        </label>
      )}
      specs={{ input: "XML", output: "Minified XML", maxSize: "1 MB" }}
    />
  );
}
