import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import type { EnvFormatOptions } from "./engine";
import config from "./tool.config";

export default function EnvFileFormatterTool() {
  return (
    <TextToolShell<EnvFormatOptions>
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ uppercaseKeys: false }}
      actionLabel="Format .env"
      renderOptions={(options, setOptions) => (
        <CheckOption label="Upper-case key names" checked={options.uppercaseKeys} onChange={(uppercaseKeys) => setOptions({ uppercaseKeys })} />
      )}
      specs={{ input: ".env text", output: "Tidied .env", maxSize: "1 MB" }}
    />
  );
}
