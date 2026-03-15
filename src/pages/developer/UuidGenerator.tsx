import { useState } from "react";
import { Hash } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const UuidGenerator = () => {
  const [count, setCount] = useState(1);
  const [uuids, setUuids] = useState<string[]>([]);

  const generate = () => {
    const list = Array.from({ length: count }, () => crypto.randomUUID());
    setUuids(list);
    toast.success(`${count} UUID(s) generated!`);
  };

  return (
    <ToolPageLayout title="UUID Generator" description="Generate random UUID v4 identifiers" icon={Hash} colorClass="bg-tool-dev-hash">
      <div className="space-y-4 py-6">
        <div className="flex items-center gap-3">
          <label className="text-sm font-medium text-foreground">Count:</label>
          <Input type="number" value={count} onChange={(e) => setCount(Math.max(1, Math.min(100, Number(e.target.value))))} className="w-24" min={1} max={100} />
          <Button onClick={generate}>Generate UUIDs</Button>
        </div>
        {uuids.length > 0 && (
          <div className="space-y-2">
            <Textarea value={uuids.join("\n")} readOnly rows={Math.min(uuids.length, 10)} className="font-mono text-sm bg-muted/50" />
            <Button variant="secondary" size="sm" onClick={() => { navigator.clipboard.writeText(uuids.join("\n")); toast.success("Copied!"); }}>Copy All</Button>
          </div>
        )}
      </div>
      <HowToUseSection steps={["Set how many UUIDs to generate", "Click Generate UUIDs", "Copy the results"]} />
      <FAQSection toolName="UUID Generator" />
      <RelatedToolsGrid currentToolHref="/uuid-generator" />
    </ToolPageLayout>
  );
};

export default UuidGenerator;
