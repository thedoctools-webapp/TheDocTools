import { Minimize2 } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const minifyCss = (css: string): string => css
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ")
  .replace(/\s*([{}:;,])\s*/g, "$1")
  .replace(/;}/g, "}")
  .trim();

const CssMinifier = () => (
  <DevToolLayout
    title="CSS Minifier"
    description="Minify CSS by removing whitespace and comments"
    icon={Minimize2}
    colorClass="bg-tool-dev-formatter"
    href="/css-minifier"
    inputLabel="CSS Input"
    outputLabel="Minified CSS"
    inputLanguage="css"
    inputPlaceholder="Paste CSS code..."
    actionLabel="Minify CSS"
    process={minifyCss}
    showSizeStats
    liveProcess
  />
);

export default CssMinifier;
