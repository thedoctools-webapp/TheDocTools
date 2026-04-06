import { WrapText } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const TextWrap = () => (
  <DevToolLayout
    title="Text Wrap Tool"
    description="Wrap text at a specified character width"
    icon={WrapText}
    colorClass="bg-tool-dev-text"
    href="/text-wrap"
    inputLabel="Input Text"
    outputLabel="Wrapped Text"
    inputPlaceholder="Enter text to wrap at 80 characters..."
    actionLabel="Wrap Text"
    process={(input) => {
      const width = 80;
      const words = input.split(/\s+/);
      const lines: string[] = [];
      let current = "";
      for (const word of words) {
        if (current.length + word.length + 1 > width) {
          lines.push(current);
          current = word;
        } else {
          current = current ? current + " " + word : word;
        }
      }
      if (current) lines.push(current);
      return lines.join("\n");
    }}
    liveProcess
  />
);

export default TextWrap;
