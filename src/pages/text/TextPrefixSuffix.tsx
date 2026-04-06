import { WrapText } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const TextPrefixSuffix = () => (
  <DevToolLayout
    title="Text Prefix/Suffix Adder"
    description="Add a prefix and/or suffix to every line of text"
    icon={WrapText}
    colorClass="bg-tool-dev-text"
    href="/text-prefix-suffix"
    inputLabel="Text Input"
    outputLabel="Result"
    inputPlaceholder="Enter text (one item per line)..."
    actionLabel="Add Prefix/Suffix"
    process={(input) => {
      const prefix = "• ";
      const suffix = ";";
      return input.split("\n").map(l => l.trim() ? `${prefix}${l}${suffix}` : l).join("\n");
    }}
    liveProcess
  />
);

export default TextPrefixSuffix;
