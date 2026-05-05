import { Type } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const inspect = (text: string): string => {
  if (!text) return "";
  const chars = Array.from(text);
  const lines = chars.slice(0, 500).map((ch, i) => {
    const cp = ch.codePointAt(0)!;
    const hex = "U+" + cp.toString(16).toUpperCase().padStart(4, "0");
    const display = ch === "\n" ? "\\n" : ch === "\t" ? "\\t" : ch === " " ? "·" : ch;
    return `${String(i).padStart(4)}  ${display.padEnd(4)}  ${hex.padEnd(8)}  dec=${cp}`;
  });
  const note = chars.length > 500 ? `\n\n(showing first 500 of ${chars.length} chars)` : "";
  return `Total characters: ${chars.length}\nByte length (UTF-8): ${new Blob([text]).size}\n\nIDX   CHAR  CODE      DECIMAL\n${"─".repeat(40)}\n${lines.join("\n")}${note}`;
};

const UnicodeInspector = () => (
  <DevToolLayout
    title="Unicode Inspector"
    description="Inspect every Unicode code point in a string"
    icon={Type}
    colorClass="bg-tool-dev-web"
    href="/unicode-inspector"
    inputLabel="Text"
    outputLabel="Code Points"
    inputPlaceholder="Hello 👋 世界"
    actionLabel="Inspect"
    process={inspect}
    liveProcess
  />
);

export default UnicodeInspector;
