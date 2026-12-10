import { ShieldCheck } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ColorResult } from "../shared/ColorControls";
import config from "./tool.config";

export default function ColorAccessibilityCheckerTool() {
  return (
    <TextToolShell<object>
      config={config}
      icon={ShieldCheck}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      actionLabel="Compare colours"
      renderResult={(output) => <ColorResult output={output} />}
      specs={{ input: "One colour per line, for example Text: #ffffff", output: "Contrast table", maxSize: "20 colours" }}
    />
  );
}
