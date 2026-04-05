import { Minimize2 } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const minifyJs = (js: string): string => js
  .replace(/\/\/.*$/gm, "")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ")
  .replace(/\s*([{}();,=+\-*/<>!&|?:])\s*/g, "$1")
  .trim();

const JsMinifier = () => (
  <DevToolLayout
    title="JavaScript Minifier"
    description="Minify JavaScript by removing whitespace and comments"
    icon={Minimize2}
    colorClass="bg-tool-dev-formatter"
    href="/js-minifier"
    inputLabel="JavaScript Input"
    outputLabel="Minified JavaScript"
    inputLanguage="javascript"
    inputPlaceholder="Paste JavaScript code..."
    actionLabel="Minify JS"
    process={minifyJs}
    showSizeStats
    liveProcess
  />
);

export default JsMinifier;
