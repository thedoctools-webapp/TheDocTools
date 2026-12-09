import { FileSpreadsheet } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import config from "./tool.config";
import { DEFAULT_XML_TO_CSV_OPTIONS, type XmlToCsvOptions } from "./engine";

export default function XmlToCsvTool() {
  return (
    <TextToolShell<XmlToCsvOptions>
      config={config}
      icon={FileSpreadsheet}
      colorClass="bg-role-data"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_XML_TO_CSV_OPTIONS}
      actionLabel="Convert to CSV"
      renderOptions={(options, setOptions) => (
        <div className="space-y-1">
          <Label htmlFor="xml-row-tag">Row tag name (empty to use each child of the top element)</Label>
          <Input id="xml-row-tag" className="h-11 w-64 font-mono" spellCheck={false} placeholder="record" value={options.rowTag} onChange={(event) => setOptions({ ...options, rowTag: event.target.value })} />
        </div>
      )}
      specs={{ input: "XML", output: "CSV", maxSize: "1 MB" }}
    />
  );
}
