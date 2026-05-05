import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const escape = (text: string): string => Array.from(text).map(ch => {
  const cp = ch.codePointAt(0)!;
  if (cp < 128 && /[\x20-\x7E]/.test(ch)) return ch;
  if (cp <= 0xFFFF) return "\\u" + cp.toString(16).padStart(4, "0");
  return "\\u{" + cp.toString(16) + "}";
}).join("");

const UnicodeEscape = () => (
  <DevToolLayout
    title="Unicode Escape Encoder"
    description="Convert non-ASCII characters to \\uXXXX escapes"
    icon={Code}
    colorClass="bg-tool-dev-encoding"
    href="/unicode-escape"
    inputLabel="Text"
    outputLabel="Escaped"
    inputPlaceholder="Café 日本語 🎉"
    actionLabel="Escape"
    process={escape}
    liveProcess
  />
);

export default UnicodeEscape;
