import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const minify = (text: string): string => {
  try { return JSON.stringify(JSON.parse(text)); }
  catch { throw new Error("Invalid JSON"); }
};

const JsonMinifier = () => (
  <DevToolLayout
    title="JSON Minifier"
    description="Minify JSON by removing whitespace and formatting"
    icon={Code}
    colorClass="bg-tool-dev-json"
    href="/json-minifier"
    inputLabel="JSON Input"
    outputLabel="Minified JSON"
    inputLanguage="json"
    inputPlaceholder="Paste JSON to minify..."
    actionLabel="Minify JSON"
    process={minify}
    showSizeStats
    liveProcess
  />
);

export default JsonMinifier;
