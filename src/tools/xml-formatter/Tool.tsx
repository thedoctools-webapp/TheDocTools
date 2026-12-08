import { Code } from "lucide-react";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import type { XmlFormatOptions } from "./engine";
import config from "./tool.config";

const INDENTS: Array<[XmlFormatOptions["indent"], string]> = [["2", "2 spaces"], ["4", "4 spaces"], ["tab", "Tabs"]];

export default function XmlFormatterTool() {
  return (
    <TextToolShell<XmlFormatOptions>
      config={config}
      icon={Code}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      defaultOptions={{ indent: "2" }}
      actionLabel="Format XML"
      renderOptions={(options, setOptions) => (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Indent size">
          {INDENTS.map(([indent, label]) => (
            <Button key={indent} type="button" size="sm" variant={options.indent === indent ? "default" : "outline"} aria-pressed={options.indent === indent} onClick={() => setOptions({ indent })}>
              {label}
            </Button>
          ))}
        </div>
      )}
      specs={{ input: "XML", output: "Indented XML", maxSize: "1 MB" }}
    />
  );
}
