import { useState } from "react";
import { Globe } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const HttpHeaderParser = () => {
  const [input, setInput] = useState("");
  const [headers, setHeaders] = useState<[string, string][]>([]);

  const handleParse = () => {
    if (!input.trim()) { toast.error("Paste HTTP headers."); return; }
    const parsed = input.split("\n").map(line => {
      const idx = line.indexOf(":");
      if (idx === -1) return null;
      return [line.slice(0, idx).trim(), line.slice(idx + 1).trim()] as [string, string];
    }).filter(Boolean) as [string, string][];
    setHeaders(parsed);
    toast.success(`${parsed.length} headers parsed!`);
  };

  return (
    <ToolPageLayout title="HTTP Header Parser" description="Parse and analyze HTTP response headers" icon={Globe} colorClass="bg-tool-dev-web">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder={"Content-Type: application/json\nCache-Control: no-cache\nX-Request-Id: abc123"} rows={8} className="font-mono text-sm" />
        <Button onClick={handleParse}>Parse Headers</Button>
        {headers.length > 0 && (
          <div className="rounded-lg border divide-y">
            {headers.map(([key, val], i) => (
              <div key={i} className="flex gap-4 px-4 py-2 text-sm">
                <span className="font-medium text-foreground w-48 shrink-0">{key}</span>
                <span className="font-mono text-muted-foreground break-all">{val}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <HowToUseSection steps={["Paste HTTP headers (one per line)", "Click Parse Headers", "View parsed key-value pairs"]} />
      <FAQSection toolName="HTTP Header Parser" />
      <RelatedToolsGrid currentToolHref="/http-header-parser" />
    </ToolPageLayout>
  );
};

export default HttpHeaderParser;
