import { Lock } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const JsObfuscator = () => (
  <DevToolLayout
    title="JS Obfuscator"
    description="Basic JavaScript obfuscation by renaming variables and encoding strings"
    icon={Lock}
    colorClass="bg-tool-dev-formatter"
    href="/js-obfuscator"
    inputLabel="JavaScript Input"
    outputLabel="Obfuscated Output"
    inputLanguage="javascript"
    outputLanguage="javascript"
    inputPlaceholder="Enter JavaScript code to obfuscate..."
    actionLabel="Obfuscate"
    process={(input) => {
      let result = input;
      // Encode string literals
      result = result.replace(/"([^"\\]*)"/g, (_, str) => {
        const encoded = Array.from(str).map((c: string) => "\\x" + c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
        return `"${encoded}"`;
      });
      result = result.replace(/'([^'\\]*)'/g, (_, str) => {
        const encoded = Array.from(str).map((c: string) => "\\x" + c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
        return `'${encoded}'`;
      });
      // Remove comments
      result = result.replace(/\/\/.*$/gm, "");
      result = result.replace(/\/\*[\s\S]*?\*\//g, "");
      // Remove extra whitespace
      result = result.replace(/\s+/g, " ").trim();
      return result;
    }}
    showSizeStats
  />
);

export default JsObfuscator;
