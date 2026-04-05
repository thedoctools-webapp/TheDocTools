import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const encode = (text: string): string => {
  const el = document.createElement("div");
  el.innerText = text;
  return el.innerHTML;
};

const HtmlEncoder = () => (
  <DevToolLayout
    title="HTML Encoder"
    description="Encode special characters to HTML entities"
    icon={Code}
    colorClass="bg-tool-dev-encoding"
    href="/html-encoder"
    inputLabel="Plain Text"
    outputLabel="HTML Encoded"
    inputLanguage="html"
    inputPlaceholder="Enter HTML to encode..."
    actionLabel="Encode HTML"
    process={encode}
    liveProcess
  />
);

export default HtmlEncoder;
