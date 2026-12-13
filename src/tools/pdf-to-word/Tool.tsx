import { FileOutput } from "lucide-react";
import ToolShell from "../shell/ToolShell";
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
    defaultOptions={{ pages: "all", range: "", layout: "paragraphs", order: "stored", pageBreaks: true }}
    reorderable={false}
    actionLabel={() => "Convert to Word"}
    renderOptions={(o, set) => (
      <div className="space-y-4">
        <PagesChoice o={o} set={set} id="ptw" />
        <ChoiceRow label="Lines" value={o.layout} choices={[["paragraphs", "Join lines into paragraphs"], ["lines", "Keep every line"]]} onChange={(layout) => set({ ...o, layout })} />
        <ChoiceRow label="Reading order" value={o.order} choices={[["stored", "As stored in the file"], ["position", "Top to bottom"]]} onChange={(order) => set({ ...o, order })} />
        <p className="text-sm text-muted-foreground">Keep "As stored in the file" for pages with columns. Try "Top to bottom" if the text comes out jumbled.</p>
        <CheckOption label="Start each PDF page on a new Word page" checked={o.pageBreaks} onChange={(pageBreaks) => set({ ...o, pageBreaks })} />
        <p className="text-sm text-muted-foreground">Text and its sizes are carried over. Pictures, drawn tables, fonts and colours are not.</p>
      </div>
    )}
  />
);

export default PdfToWordTool;
