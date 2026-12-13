import { FileOutput } from "lucide-react";
import ToolShell from "../shell/ToolShell";
import { ConversionNotice } from "../shared/ConversionNotice";
import { PagesChoice } from "../shared/NoteControls";
import { CheckOption, ChoiceRow } from "../shared/TextOptionControls";
import config from "./tool.config";
import type { Options } from "./engine";

const PdfToWordTool = () => (
  <ToolShell<Options>
    config={config}
    icon={FileOutput}
    colorClass="bg-role-document"
    loadEngine={() => import("./engine")}
    defaultOptions={{ pages: "all", range: "", layout: "paragraphs", order: "stored", pageBreaks: true, tables: true, pictures: true, edges: "move" }}
    notice={<ConversionNotice
      keeps="the text in paragraphs with its sizes, tables rebuilt from text that lines up in columns, the pictures drawn on the pages, repeated page headers and footers (moved into the Word header and footer), and page starts."
      differs="a PDF stores no paragraphs or tables, so both are worked out from where the text sits and can be wrong. Fonts, colours, bold and italic, columns, drawn lines and exact places are not carried over. Scanned pages hold no text: run OCR PDF first."
    />}
    reorderable={false}
    actionLabel={() => "Convert to Word"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <PagesChoice o={o} set={set} id="ptw" />
        <ChoiceRow label="Lines" value={o.layout} choices={[["paragraphs", "Join lines into paragraphs"], ["lines", "Keep every line"]]} onChange={(layout) => set({ ...o, layout })} />
        <ChoiceRow label="Reading order" value={o.order} choices={[["stored", "As stored in the file"], ["position", "Top to bottom"]]} onChange={(order) => set({ ...o, order })} />
        <p className="text-sm text-muted-foreground">Keep "As stored in the file" for pages with columns. Try "Top to bottom" if the text comes out jumbled.</p>
        <CheckOption label="Start each PDF page on a new Word page" checked={o.pageBreaks} onChange={(pageBreaks) => set({ ...o, pageBreaks })} />
        <CheckOption label="Rebuild tables from text that lines up in columns" checked={o.tables !== false} onChange={(tables) => set({ ...o, tables })} />
        <CheckOption label="Carry over the pictures on the pages" checked={o.pictures !== false} onChange={(pictures) => set({ ...o, pictures })} />
        <ChoiceRow label="Repeated page headers and footers" value={o.edges ?? "move"} choices={[["move", "Move into the Word header and footer"], ["keep", "Keep in the text"]]} onChange={(edges) => set({ ...o, edges })} />
      </div>
    )}
  />
);

export default PdfToWordTool;
