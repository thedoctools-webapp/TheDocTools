import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const beautifyCss = (css: string): string => css
  .replace(/\s*{\s*/g, " {\n  ")
  .replace(/\s*}\s*/g, "\n}\n\n")
  .replace(/;\s*/g, ";\n  ")
  .replace(/\n {2}\n}/g, "\n}")
  .replace(/\n{3,}/g, "\n\n")
  .trim();

const CssBeautifier = () => (
  <DevToolLayout
    title="CSS Beautifier"
    description="Format and indent CSS code for readability"
    icon={Code}
    colorClass="bg-tool-dev-formatter"
    href="/css-beautifier"
    inputLabel="CSS Input"
    outputLabel="Formatted CSS"
    inputLanguage="css"
    inputPlaceholder="Paste CSS code..."
    actionLabel="Beautify CSS"
    process={beautifyCss}
    liveProcess
  />
);

export default CssBeautifier;
