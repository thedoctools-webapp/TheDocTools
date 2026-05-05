import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const escape = (text: string): string => text
  .replace(/\\/g, "\\\\")
  .replace(/"/g, '\\"')
  .replace(/\n/g, "\\n")
  .replace(/\r/g, "\\r")
  .replace(/\t/g, "\\t")
  .replace(/\f/g, "\\f")
  .replace(/[\x00-\x1f]/g, c => "\\x" + c.charCodeAt(0).toString(16).padStart(2, "0"));

const StringEscape = () => (
  <DevToolLayout
    title="String Escape"
    description="Escape special characters for JSON/JS string literals"
    icon={Code}
    colorClass="bg-tool-dev-encoding"
    href="/string-escape"
    inputLabel="Raw String"
    outputLabel="Escaped"
    inputPlaceholder='Multi-line\ntext with "quotes"'
    actionLabel="Escape"
    process={escape}
    liveProcess
  />
);

export default StringEscape;
