import { Code } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { ChoiceRow } from "../shared/TextOptionControls";
import type { BulletMark, HeadingStyle, LinkStyle } from "../shared/markdownText";
import config from "./tool.config";
import { DEFAULT_OPTIONS, type HtmlToMarkdownToolOptions } from "./engine";

export default function HtmlToMarkdownTool() {
  return (
    <TextToolShell<HtmlToMarkdownToolOptions>
      config={config}
      icon={Code}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_OPTIONS}
      actionLabel="Convert to Markdown"
      renderOptions={(options, setOptions) => (
        <div className="grid gap-3 md:grid-cols-3">
          <ChoiceRow<HeadingStyle> label="Headings" value={options.headings} choices={[["atx", "# Heading"], ["setext", "Underlined"]]} onChange={(headings) => setOptions({ ...options, headings })} />
          <ChoiceRow<BulletMark> label="List mark" value={options.bullet} choices={[["-", "-"], ["*", "*"], ["+", "+"]]} onChange={(bullet) => setOptions({ ...options, bullet })} />
          <ChoiceRow<LinkStyle> label="Links" value={options.links} choices={[["inlined", "In the text"], ["referenced", "Numbered at the end"]]} onChange={(links) => setOptions({ ...options, links })} />
        </div>
      )}
      specs={{ input: "HTML", output: "Markdown" }}
    />
  );
}
