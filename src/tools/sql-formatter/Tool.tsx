import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, ChoiceButtons } from "../shared/TextOptionControls";
import type { SqlFormatOptions } from "./engine";
import config from "./tool.config";

export default function SqlFormatterTool() {
  return (
    <TextToolShell<SqlFormatOptions>
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ dialect: "standard", uppercase: true }}
      actionLabel="Format SQL"
      renderOptions={(options, setOptions) => (
        <div className="space-y-3">
          <ChoiceButtons label="Database style" value={options.dialect} choices={[["standard", "Standard / PostgreSQL"], ["mysql", "MySQL / MariaDB"]] as const} onChange={(dialect) => setOptions({ ...options, dialect })} />
          <CheckOption label="Upper-case keywords" checked={options.uppercase} onChange={(uppercase) => setOptions({ ...options, uppercase })} />
        </div>
      )}
      specs={{ input: "SQL", output: "Formatted SQL", maxSize: "1 MB" }}
    />
  );
}
