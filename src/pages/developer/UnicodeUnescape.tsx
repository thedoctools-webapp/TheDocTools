import { Unlock } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const unescape = (text: string): string => text
  .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
  .replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\r/g, "\r");

const UnicodeUnescape = () => (
  <DevToolLayout
    title="Unicode Unescape"
    description="Decode \\uXXXX, \\u{...}, \\xNN escape sequences"
    icon={Unlock}
    colorClass="bg-tool-dev-encoding"
    href="/unicode-unescape"
    inputLabel="Escaped Text"
    outputLabel="Decoded"
    inputPlaceholder="Caf\\u00e9 \\u65e5\\u672c\\u8a9e"
    actionLabel="Unescape"
    process={unescape}
    liveProcess
  />
);

export default UnicodeUnescape;
