import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const decode = (text: string): string => {
  const el = document.createElement("div");
  el.innerHTML = text;
  return el.textContent || el.innerText || "";
};

const HtmlDecoder = () => (
  <DevToolLayout
    title="HTML Decoder"
    description="Decode HTML entities to plain text"
    icon={Code}
    colorClass="bg-tool-dev-encoding"
    href="/html-decoder"
    inputLabel="HTML Entities Input"
    outputLabel="Decoded Text"
    inputLanguage="html"
    inputPlaceholder="Paste HTML entities..."
    actionLabel="Decode HTML"
    process={decode}
    liveProcess
  />
);

export default HtmlDecoder;
