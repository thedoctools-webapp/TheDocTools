import { useState } from "react";
import { ArrowUpDown } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import CodeEditor from "@/components/CodeEditor";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

const TextReverser = () => {
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");

  const reverseChars = () => { setOutput([...input].reverse().join("")); toast.success("Characters reversed!"); };
  const reverseWords = () => { setOutput(input.split(" ").reverse().join(" ")); toast.success("Words reversed!"); };
  const reverseLines = () => { setOutput(input.split("\n").reverse().join("\n")); toast.success("Lines reversed!"); };

  return (
    <ToolPageLayout title="Text Reverser" description="Reverse text by characters, words, or lines" icon={ArrowUpDown} colorClass="bg-tool-dev-text">
      <div className="space-y-4 py-6">
        <CodeEditor value={input} onChange={setInput} label="Input" placeholder="Enter text to reverse..." showClearButton showStats minHeight={150} />
        <div className="flex flex-wrap gap-2">
          <Button onClick={reverseChars}>Reverse Characters</Button>
          <Button onClick={reverseWords} variant="outline">Reverse Words</Button>
          <Button onClick={reverseLines} variant="outline">Reverse Lines</Button>
        </div>
        {output && <CodeEditor value={output} readOnly label="Reversed Output" showStats showCopyButton minHeight={150} />}
      </div>
      <HowToUseSection steps={["Enter text to reverse", "Choose reversal mode", "Copy the result"]} />
      <FAQSection toolName="Text Reverser" />
      <RelatedToolsGrid currentToolHref="/text-reverser" />
    </ToolPageLayout>
  );
};

export default TextReverser;
