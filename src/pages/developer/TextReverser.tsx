import { useState } from "react";
import { ArrowUpDown } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const TextReverser = () => {
  const [text, setText] = useState("");

  const reverseChars = () => { setText([...text].reverse().join("")); toast.success("Text reversed!"); };
  const reverseWords = () => { setText(text.split(" ").reverse().join(" ")); toast.success("Words reversed!"); };
  const reverseLines = () => { setText(text.split("\n").reverse().join("\n")); toast.success("Lines reversed!"); };

  return (
    <ToolPageLayout title="Text Reverser" description="Reverse text by characters, words, or lines" icon={ArrowUpDown} colorClass="bg-tool-dev-text">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Enter text to reverse..." rows={6} className="font-mono text-sm" />
        <div className="flex flex-wrap gap-2">
          <Button onClick={reverseChars}>Reverse Characters</Button>
          <Button onClick={reverseWords} variant="outline">Reverse Words</Button>
          <Button onClick={reverseLines} variant="outline">Reverse Lines</Button>
          <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(text); toast.success("Copied!"); }}>Copy</Button>
          <Button variant="ghost" size="sm" onClick={() => setText("")}>Clear</Button>
        </div>
      </div>
      <HowToUseSection steps={["Enter text to reverse", "Choose reversal mode", "Copy the result"]} />
      <FAQSection toolName="Text Reverser" />
      <RelatedToolsGrid currentToolHref="/text-reverser" />
    </ToolPageLayout>
  );
};

export default TextReverser;
