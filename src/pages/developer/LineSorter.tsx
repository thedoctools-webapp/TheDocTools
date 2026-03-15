import { useState } from "react";
import { ArrowUpDown } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const LineSorter = () => {
  const [text, setText] = useState("");

  const sort = (reverse = false) => {
    if (!text.trim()) { toast.error("Enter text first."); return; }
    const lines = text.split("\n").sort((a, b) => a.localeCompare(b));
    setText(reverse ? lines.reverse().join("\n") : lines.join("\n"));
    toast.success("Lines sorted!");
  };

  return (
    <ToolPageLayout title="Line Sorter" description="Sort lines of text alphabetically" icon={ArrowUpDown} colorClass="bg-tool-dev-text">
      <div className="space-y-4 py-6">
        <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Enter text with multiple lines..." rows={10} className="font-mono text-sm" />
        <div className="flex gap-2">
          <Button onClick={() => sort(false)}>Sort A → Z</Button>
          <Button onClick={() => sort(true)} variant="outline">Sort Z → A</Button>
          <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(text); toast.success("Copied!"); }}>Copy</Button>
          <Button variant="ghost" size="sm" onClick={() => setText("")}>Clear</Button>
        </div>
      </div>
      <HowToUseSection steps={["Enter or paste multi-line text", "Click Sort A→Z or Z→A", "Copy the sorted result"]} />
      <FAQSection toolName="Line Sorter" />
      <RelatedToolsGrid currentToolHref="/line-sorter" />
    </ToolPageLayout>
  );
};

export default LineSorter;
