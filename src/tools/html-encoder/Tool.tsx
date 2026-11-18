import { Code } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import type { HtmlEncodeOptions } from "./engine";
import config from "./tool.config";

const SCOPES: { value: HtmlEncodeOptions["scope"]; label: string }[] = [
  { value: "essential", label: "Special characters only" },
  { value: "non-ascii", label: "Also non-ASCII" },
];

export default function HtmlEncoderTool() {
  return (
    <TextToolShell<HtmlEncodeOptions>
      config={config}
      icon={Code}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={{ scope: "essential" }}
      actionLabel="Encode HTML"
      renderOptions={(options, setOptions) => (
        <div>
          <p className="mb-2 text-sm font-medium text-foreground">Characters to encode</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Characters to encode">
            {SCOPES.map((scope) => (
              <Button key={scope.value} type="button" size="sm" variant={options.scope === scope.value ? "default" : "outline"} aria-pressed={options.scope === scope.value} onClick={() => setOptions({ scope: scope.value })}>
                {scope.label}
              </Button>
            ))}
          </div>
        </div>
      )}
      specs={{ input: "Text or markup", output: "HTML-escaped text", maxSize: "1 MB" }}
    />
  );
}
