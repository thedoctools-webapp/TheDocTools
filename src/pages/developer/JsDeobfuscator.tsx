import { Unlock } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const JsDeobfuscator = () => (
  <DevToolLayout
    title="JS Deobfuscator"
    description="Attempt to deobfuscate JavaScript by decoding hex strings and formatting"
    icon={Unlock}
    colorClass="bg-tool-dev-formatter"
    href="/js-deobfuscator"
    inputLabel="Obfuscated JavaScript"
    outputLabel="Deobfuscated Output"
    inputLanguage="javascript"
    outputLanguage="javascript"
    inputPlaceholder="Paste obfuscated JavaScript..."
    actionLabel="Deobfuscate"
    process={(input) => {
      let result = input;
      // Decode hex escape sequences
      result = result.replace(/\\x([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
      // Decode unicode escapes
      result = result.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
      // Format: add newlines after ; and { and }
      result = result.replace(/;/g, ";\n");
      result = result.replace(/{/g, "{\n");
      result = result.replace(/}/g, "\n}\n");
      // Clean up multiple newlines
      result = result.replace(/\n\s*\n/g, "\n");
      return result.trim();
    }}
    showSizeStats
  />
);

export default JsDeobfuscator;
