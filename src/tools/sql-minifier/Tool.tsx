import { Minimize2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import type { SqlMinifyOptions } from "./engine";
import config from "./tool.config";

const DIALECTS: Array<[SqlMinifyOptions["dialect"], string]> = [["standard", "Standard / PostgreSQL"], ["mysql", "MySQL / MariaDB"]];

export default function SqlMinifierTool() {
  return (
    <TextToolShell<SqlMinifyOptions>
      config={config}
      icon={Minimize2}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ dialect: "standard" }}
      actionLabel="Minify SQL"
      renderOptions={(options, setOptions) => (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Database style">
          {DIALECTS.map(([dialect, label]) => (
            <Button key={dialect} type="button" size="sm" variant={options.dialect === dialect ? "default" : "outline"} aria-pressed={options.dialect === dialect} onClick={() => setOptions({ dialect })}>
              {label}
            </Button>
          ))}
        </div>
      )}
      specs={{ input: "SQL", output: "Minified SQL", maxSize: "1 MB" }}
    />
  );
}
