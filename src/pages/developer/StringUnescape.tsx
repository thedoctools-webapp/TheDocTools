import { Unlock } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const unescape = (text: string): string => {
  try {
    return JSON.parse('"' + text.replace(/\\?"/g, '\\"') + '"');
  } catch {
    return text
      .replace(/\\n/g, "\n").replace(/\\r/g, "\r").replace(/\\t/g, "\t")
      .replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
};

const StringUnescape = () => (
  <DevToolLayout
    title="String Unescape"
    description="Decode escaped JSON/JS string literals back to raw text"
    icon={Unlock}
    colorClass="bg-tool-dev-encoding"
    href="/string-unescape"
    inputLabel="Escaped String"
    outputLabel="Raw Text"
    inputPlaceholder='Hello\\nWorld\\t\\"quoted\\"'
    actionLabel="Unescape"
    process={unescape}
    liveProcess
  />
);

export default StringUnescape;
