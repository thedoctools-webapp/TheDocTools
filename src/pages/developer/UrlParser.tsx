import { useState } from "react";
import { Globe } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const UrlParser = () => {
  const [input, setInput] = useState("");
  const [parts, setParts] = useState<Record<string, string> | null>(null);

  const handleParse = () => {
    if (!input.trim()) { toast.error("Enter a URL."); return; }
    try {
      const url = new URL(input);
      const params: Record<string, string> = {};
      url.searchParams.forEach((v, k) => { params[k] = v; });
      setParts({
        Protocol: url.protocol,
        Host: url.host,
        Hostname: url.hostname,
        Port: url.port || "(default)",
        Pathname: url.pathname,
        Search: url.search,
        Hash: url.hash,
        Origin: url.origin,
        ...Object.keys(params).length ? { "Query Params": JSON.stringify(params, null, 2) } : {},
      });
      toast.success("URL parsed!");
    } catch { toast.error("Invalid URL."); }
  };

  return (
    <ToolPageLayout title="URL Parser" description="Parse and analyze URL components" icon={Globe} colorClass="bg-tool-dev-web">
      <div className="space-y-4 py-6">
        <div className="flex gap-2">
          <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Enter URL, e.g. https://example.com/path?key=value" className="font-mono text-sm flex-1" />
          <Button onClick={handleParse}>Parse URL</Button>
        </div>
        {parts && (
          <div className="rounded-lg border divide-y">
            {Object.entries(parts).map(([key, val]) => (
              <div key={key} className="flex gap-4 px-4 py-2 text-sm">
                <span className="font-medium text-foreground w-32 shrink-0">{key}</span>
                <span className="font-mono text-muted-foreground break-all">{val || "(empty)"}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <HowToUseSection steps={["Enter a full URL", "Click Parse URL", "View all URL components"]} />
      <FAQSection toolName="URL Parser" />
      <RelatedToolsGrid currentToolHref="/url-parser" />
    </ToolPageLayout>
  );
};

export default UrlParser;
