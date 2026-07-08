import { Search } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const TextEncodingDetector = () => (
  <DevToolLayout
    title="Text Encoding Detector"
    description="Detect the likely encoding of text and show character analysis"
    icon={Search}
    colorClass="bg-tool-dev-encoding"
    href="/text-encoding-detector"
    inputLabel="Input Text"
    outputLabel="Encoding Analysis"
    inputPlaceholder="Paste text to analyze encoding..."
    actionLabel="Analyze Encoding"
    process={(input) => {
      // eslint-disable-next-line no-control-regex
      const hasUtf8Multi = /[^\x00-\x7F]/.test(input);
      // eslint-disable-next-line no-control-regex
      const hasAsciiOnly = /^[\x00-\x7F]*$/.test(input);
      const hasBom = input.charCodeAt(0) === 0xFEFF;
      const lines = [
        `Characters: ${input.length}`,
        `Bytes (UTF-8 estimate): ${new Blob([input]).size}`,
        `ASCII-only: ${hasAsciiOnly ? "Yes" : "No"}`,
        `Has multibyte characters: ${hasUtf8Multi ? "Yes" : "No"}`,
        `Has BOM: ${hasBom ? "Yes" : "No"}`,
        ``,
        `Likely encoding: ${hasAsciiOnly ? "ASCII / UTF-8" : "UTF-8 (with multibyte)"}`,
        ``,
        `Character ranges found:`,
        hasAsciiOnly ? "  - Basic ASCII (0x00-0x7F)" : "",
        hasUtf8Multi ? "  - Extended Unicode characters" : "",
        /[\u4e00-\u9fff]/.test(input) ? "  - CJK Unified Ideographs" : "",
        /[\u0400-\u04FF]/.test(input) ? "  - Cyrillic characters" : "",
        /[\u0600-\u06FF]/.test(input) ? "  - Arabic characters" : "",
        /[\u00C0-\u00FF]/.test(input) ? "  - Latin Extended characters" : "",
      ].filter(Boolean).join("\n");
      return lines;
    }}
    liveProcess
  />
);

export default TextEncodingDetector;
