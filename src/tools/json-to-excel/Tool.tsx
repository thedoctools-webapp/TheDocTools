import { useState } from "react";
import { FileSpreadsheet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import ToolShell from "../shell/ToolShell";
import config from "./tool.config";
import type { Options } from "./engine";

/** Pasted JSON is handed to the tool as a file made in the page, so it follows the same path as a chosen file. */
function PasteJson({ addFiles }: { addFiles: (list: File[]) => void }) {
  const [text, setText] = useState("");
  return (
    <div className="space-y-2">
      <Label htmlFor="json-paste">Or paste JSON here</Label>
      <Textarea id="json-paste" className="font-mono" rows={5} spellCheck={false} placeholder='[{"name": "Ada", "age": 36}]' value={text} onChange={(event) => setText(event.target.value)} />
      <Button type="button" variant="outline" className="min-h-11" disabled={text.trim() === ""} onClick={() => { addFiles([new File([text], "pasted.json", { type: "application/json" })]); setText(""); }}>Use this text</Button>
    </div>
  );
}

const JsonToExcelTool = () => (
  <ToolShell<Options>
    config={config}
    icon={FileSpreadsheet}
    colorClass="bg-role-data"
    loadEngine={() => import("./engine")}
    defaultOptions={{}}
    reorderable={false}
    actionLabel={() => "Convert to Excel"}
    renderInputHeader={(files, addFiles) => (files.length === 0 ? <PasteJson addFiles={addFiles} /> : null)}
  />
);

export default JsonToExcelTool;
