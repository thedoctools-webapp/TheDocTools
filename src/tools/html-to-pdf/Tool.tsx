import { useState } from "react";
import { Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import ToolShell from "../shell/ToolShell";
import { SheetControls } from "../shared/SheetControls";
import { ConversionNotice } from "../shared/ConversionNotice";
import { workerEngine } from "../shared/engineWorker";
import { CheckOption } from "../shared/TextOptionControls";
import { DEFAULT_SHEET } from "../shared/textPdf";
import config from "./tool.config";
import type { Options } from "./engine";

/** Pasted HTML is handed to the tool as a file made in the page, so it follows the same path as a chosen file. */
function PasteHtml({ addFiles }: { addFiles: (list: File[]) => void }) {
  const [text, setText] = useState("");
  return (
    <div className="space-y-2">
      <Label htmlFor="html-paste">Or paste HTML here</Label>
      <Textarea id="html-paste" className="font-mono" rows={6} spellCheck={false} placeholder="<h1>Title</h1><p>Text</p>" value={text} onChange={(event) => setText(event.target.value)} />
      <Button type="button" variant="outline" className="min-h-11" disabled={text.trim() === ""} onClick={() => { addFiles([new File([text], "pasted.html", { type: "text/html" })]); setText(""); }}>Use this HTML</Button>
    </div>
  );
}

const HtmlToPdfTool = () => (
  <ToolShell<Options>
    config={config}
    icon={Globe}
    colorClass="bg-role-document"
    loadEngine={workerEngine<Options>("html-to-pdf", () => import("./engine"))}
    notice={<ConversionNotice
      keeps="headings, paragraphs, lists, bold, italic, code, links, tables with borders or heading cells as grids, text and background colours, alignment, text sizes, and PNG or JPG pictures stored inside the HTML. Parts the page hides are left out."
      differs="the page is not shown by a browser first, so layout rules (columns, side-by-side boxes, positions), web fonts, spacing and style rules beyond simple tag, class and id rules are not applied. Pictures on the web are never fetched, and nothing in the HTML runs."
    />}
    defaultOptions={{ ...DEFAULT_SHEET, links: true }}
    reorderable={false}
    actionLabel={() => "Convert to PDF"}
    renderInputHeader={(files, addFiles) => (files.length === 0 ? <PasteHtml addFiles={addFiles} /> : null)}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <SheetControls o={o} set={set} id="htp" />
        <CheckOption label="Print link addresses after the linked words" checked={o.links} onChange={(links) => set({ ...o, links })} />
      </div>
    )}
  />
);

export default HtmlToPdfTool;
