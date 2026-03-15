import { useState } from "react";
import { Globe } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

const parseUA = (ua: string) => {
  const browser = ua.match(/(Chrome|Firefox|Safari|Edge|Opera|MSIE|Trident)[\/\s](\d+[\.\d]*)/i);
  const os = ua.match(/(Windows NT [\d.]+|Mac OS X [\d._]+|Linux|Android [\d.]+|iOS [\d._]+|iPhone OS [\d._]+)/i);
  const mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
  return {
    "User Agent": ua,
    Browser: browser ? `${browser[1]} ${browser[2]}` : "Unknown",
    "Operating System": os ? os[1].replace(/_/g, ".") : "Unknown",
    "Device Type": mobile ? "Mobile" : "Desktop",
    Platform: /Windows/i.test(ua) ? "Windows" : /Mac/i.test(ua) ? "macOS" : /Linux/i.test(ua) ? "Linux" : /Android/i.test(ua) ? "Android" : /iPhone|iPad/i.test(ua) ? "iOS" : "Unknown",
  };
};

const UserAgentParser = () => {
  const [input, setInput] = useState(navigator.userAgent);
  const [result, setResult] = useState<Record<string, string> | null>(null);

  const handleParse = () => {
    if (!input.trim()) { toast.error("Enter a user agent."); return; }
    setResult(parseUA(input));
    toast.success("User agent parsed!");
  };

  return (
    <ToolPageLayout title="User Agent Parser" description="Parse and analyze browser user agent strings" icon={Globe} colorClass="bg-tool-dev-web">
      <div className="space-y-4 py-6">
        <Textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste user agent string..." rows={3} className="font-mono text-sm" />
        <Button onClick={handleParse}>Parse User Agent</Button>
        {result && (
          <div className="rounded-lg border divide-y">
            {Object.entries(result).map(([key, val]) => (
              <div key={key} className="flex gap-4 px-4 py-2 text-sm">
                <span className="font-medium text-foreground w-36 shrink-0">{key}</span>
                <span className="font-mono text-muted-foreground break-all">{val}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <HowToUseSection steps={["Enter or use the default user agent", "Click Parse User Agent", "View browser and OS details"]} />
      <FAQSection toolName="User Agent Parser" />
      <RelatedToolsGrid currentToolHref="/user-agent-parser" />
    </ToolPageLayout>
  );
};

export default UserAgentParser;
