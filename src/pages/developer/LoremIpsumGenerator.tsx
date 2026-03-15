import { useState } from "react";
import { FileText } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const words = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt in culpa qui officia deserunt mollit anim id est laborum".split(" ");

const generateParagraph = () => {
  const len = 40 + Math.floor(Math.random() * 40);
  const sentence = Array.from({ length: len }, () => words[Math.floor(Math.random() * words.length)]).join(" ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
};

const LoremIpsumGenerator = () => {
  const [count, setCount] = useState(3);
  const [output, setOutput] = useState("");

  const generate = () => {
    setOutput(Array.from({ length: count }, generateParagraph).join("\n\n"));
    toast.success("Lorem ipsum generated!");
  };

  return (
    <ToolPageLayout title="Lorem Ipsum Generator" description="Generate placeholder text for design and development" icon={FileText} colorClass="bg-tool-dev-web">
      <div className="space-y-4 py-6">
        <div className="flex items-center gap-3">
          <label className="text-sm font-medium text-foreground">Paragraphs:</label>
          <Input type="number" value={count} onChange={(e) => setCount(Math.max(1, Math.min(50, Number(e.target.value))))} className="w-24" min={1} max={50} />
          <Button onClick={generate}>Generate</Button>
        </div>
        {output && (
          <div className="space-y-2">
            <Textarea value={output} readOnly rows={12} className="text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(output); toast.success("Copied!"); }}>Copy Text</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Set the number of paragraphs", "Click Generate", "Copy the placeholder text"]} />
      <FAQSection toolName="Lorem Ipsum Generator" />
      <RelatedToolsGrid currentToolHref="/lorem-ipsum-generator" />
    </ToolPageLayout>
  );
};

export default LoremIpsumGenerator;
