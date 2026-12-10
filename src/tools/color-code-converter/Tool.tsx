import { Palette } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ColorResult } from "../shared/ColorControls";
import config from "./tool.config";

export default function ColorCodeConverterTool() {
  return (
    <TextToolShell<object>
      config={config}
      icon={Palette}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Convert colours"
      renderResult={(output) => <ColorResult output={output} />}
      specs={{ input: "One colour per line", output: "HEX, RGB, HSL, HSV, CMYK", maxSize: "500 colours" }}
    />
  );
}
