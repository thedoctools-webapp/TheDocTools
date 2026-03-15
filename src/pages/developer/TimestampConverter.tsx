import { useState } from "react";
import { Clock } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

const TimestampConverter = () => {
  const [timestamp, setTimestamp] = useState("");
  const [dateStr, setDateStr] = useState("");
  const [result, setResult] = useState("");

  const now = () => {
    const n = Date.now();
    setTimestamp(String(n));
    setResult(new Date(n).toISOString());
    toast.success("Current timestamp set!");
  };

  const fromTimestamp = () => {
    const ts = Number(timestamp);
    if (isNaN(ts)) { toast.error("Invalid timestamp."); return; }
    const d = new Date(ts < 1e12 ? ts * 1000 : ts);
    setResult(`UTC: ${d.toUTCString()}\nISO: ${d.toISOString()}\nLocal: ${d.toLocaleString()}`);
    toast.success("Converted!");
  };

  const fromDate = () => {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) { toast.error("Invalid date."); return; }
    setResult(`Unix (s): ${Math.floor(d.getTime() / 1000)}\nUnix (ms): ${d.getTime()}`);
    toast.success("Converted!");
  };

  return (
    <ToolPageLayout title="Timestamp Converter" description="Convert between Unix timestamps and human-readable dates" icon={Clock} colorClass="bg-tool-dev-web">
      <div className="space-y-4 py-6">
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">Unix Timestamp</label>
          <div className="flex gap-2">
            <Input value={timestamp} onChange={(e) => setTimestamp(e.target.value)} placeholder="e.g. 1700000000" className="font-mono" />
            <Button onClick={fromTimestamp}>Convert →</Button>
            <Button variant="outline" onClick={now}>Now</Button>
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground">Date String</label>
          <div className="flex gap-2">
            <Input value={dateStr} onChange={(e) => setDateStr(e.target.value)} placeholder="e.g. 2024-01-15T12:00:00Z" className="font-mono" />
            <Button onClick={fromDate}>Convert →</Button>
          </div>
        </div>
        {result && (
          <div className="rounded-lg border bg-muted/50 p-4 font-mono text-sm whitespace-pre-line">{result}</div>
        )}
      </div>
      <HowToUseSection steps={["Enter a Unix timestamp or date string", "Click Convert", "View the converted result"]} />
      <FAQSection toolName="Timestamp Converter" />
      <RelatedToolsGrid currentToolHref="/timestamp-converter" />
    </ToolPageLayout>
  );
};

export default TimestampConverter;
