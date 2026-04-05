import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const beautifyHtml = (html: string, indent = "  "): string => {
  let result = "";
  let level = 0;
  const tokens = html.replace(/>\s*</g, ">\n<").split("\n");
  for (const token of tokens) {
    const t = token.trim();
    if (!t) continue;
    if (t.startsWith("</")) level = Math.max(0, level - 1);
    result += indent.repeat(level) + t + "\n";
    if (t.startsWith("<") && !t.startsWith("</") && !t.endsWith("/>") && !t.startsWith("<!") && !t.startsWith("<meta") && !t.startsWith("<link") && !t.startsWith("<input") && !t.startsWith("<br") && !t.startsWith("<hr") && !t.startsWith("<img")) {
      if (!t.includes("</")) level++;
    }
  }
  return result.trim();
};

const HtmlBeautifier = () => (
  <DevToolLayout
    title="HTML Beautifier"
    description="Format and indent HTML code for readability"
    icon={Code}
    colorClass="bg-tool-dev-formatter"
    href="/html-beautifier"
    inputLabel="HTML Input"
    outputLabel="Formatted HTML"
    inputLanguage="html"
    inputPlaceholder="Paste HTML code..."
    actionLabel="Beautify HTML"
    process={beautifyHtml}
    liveProcess
  />
);

export default HtmlBeautifier;
