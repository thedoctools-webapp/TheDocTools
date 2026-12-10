import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption, ChoiceRow } from "../shared/TextOptionControls";
import type { RawHtmlMode } from "../shared/markdownText";
import config from "./tool.config";
import { DEFAULT_OPTIONS, type MarkdownToHtmlToolOptions } from "./engine";

export default function MarkdownToHtmlTool() {
  return (
    <TextToolShell<MarkdownToHtmlToolOptions>
      config={config}
      icon={Code}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_OPTIONS}
      actionLabel="Convert to HTML"
      safetyNotice='With "Keep as HTML", any HTML in your Markdown passes through unchanged, scripts included. Choose "Show as text" for Markdown written by people you do not trust.'
      safetyNoticeTone="info"
      renderOptions={(options, setOptions) => (
        <div className="space-y-3">
          <ChoiceRow<RawHtmlMode> label="HTML written inside the Markdown" value={options.rawHtml} choices={[["keep", "Keep as HTML"], ["escape", "Show as text"]]} onChange={(rawHtml) => setOptions({ ...options, rawHtml })} />
          <CheckOption label="Turn every single line break into <br>" checked={options.lineBreaks} onChange={(lineBreaks) => setOptions({ ...options, lineBreaks })} />
        </div>
      )}
      specs={{ input: "Markdown", output: "HTML" }}
    />
  );
}
