import { Minimize2 } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const minifyHtml = (html: string): string => html
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/\s+/g, " ")
  .replace(/>\s+</g, "><")
  .trim();

const HtmlMinifier = () => (
  <DevToolLayout
    title="HTML Minifier"
    description="Minify HTML by removing whitespace and comments"
    icon={Minimize2}
    colorClass="bg-tool-dev-formatter"
    href="/html-minifier"
    inputLabel="HTML Input"
    outputLabel="Minified HTML"
    inputLanguage="html"
    inputPlaceholder="Paste HTML code..."
    actionLabel="Minify HTML"
    process={minifyHtml}
    showSizeStats
    liveProcess
  />
);

export default HtmlMinifier;
