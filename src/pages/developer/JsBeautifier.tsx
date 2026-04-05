import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const beautifyJs = (code: string): string => {
  let result = "";
  let indent = 0;
  let inString = false;
  let stringChar = "";
  for (let i = 0; i < code.length; i++) {
    const c = code[i];
    if (inString) {
      result += c;
      if (c === stringChar && code[i - 1] !== "\\") inString = false;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { inString = true; stringChar = c; result += c; continue; }
    if (c === "{" || c === "[") { result += c + "\n" + "  ".repeat(++indent); continue; }
    if (c === "}" || c === "]") { result += "\n" + "  ".repeat(--indent) + c; continue; }
    if (c === ";") { result += ";\n" + "  ".repeat(indent); continue; }
    if (c === ",") { result += ",\n" + "  ".repeat(indent); continue; }
    result += c;
  }
  return result.replace(/\n\s*\n/g, "\n").trim();
};

const JsBeautifier = () => (
  <DevToolLayout
    title="JavaScript Beautifier"
    description="Format and indent JavaScript code"
    icon={Code}
    colorClass="bg-tool-dev-formatter"
    href="/js-beautifier"
    inputLabel="JavaScript Input"
    outputLabel="Formatted JavaScript"
    inputLanguage="javascript"
    inputPlaceholder="Paste JavaScript code..."
    actionLabel="Beautify JS"
    process={beautifyJs}
    liveProcess
  />
);

export default JsBeautifier;
