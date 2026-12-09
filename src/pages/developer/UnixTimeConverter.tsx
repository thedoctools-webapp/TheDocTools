import { useState, useEffect } from "react";
import { Clock } from "lucide-react";
import ToolPageLayout from "@/components/ToolPageLayout";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";
import FAQSection from "@/components/FAQSection";
import HowToUseSection from "@/components/HowToUseSection";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { dayOfYear, isoWeek } from "@/tools/shared/zoneTime";

const UnixTimeConverter = () => {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const d = new Date(now);
  const items = [
    { label: "Unix (seconds)", value: Math.floor(now / 1000) },
    { label: "Unix (milliseconds)", value: now },
    { label: "ISO 8601", value: d.toISOString() },
    { label: "UTC", value: d.toUTCString() },
    { label: "Local", value: d.toLocaleString() },
    { label: "Day of year (local date)", value: dayOfYear(d.getFullYear(), d.getMonth() + 1, d.getDate()) },
    { label: "ISO week (local date)", value: isoWeek(d.getFullYear(), d.getMonth() + 1, d.getDate()) },
  ];

  return (
    <ToolPageLayout title="Unix Time Converter" description="View live Unix timestamp and date conversions" icon={Clock} colorClass="bg-role-dev">
      <div className="space-y-4 py-6">
        <div className="text-center py-6">
          <div className="text-5xl font-bold font-mono text-foreground">{Math.floor(now / 1000)}</div>
          <div className="text-sm text-muted-foreground mt-2">Current Unix Timestamp (live)</div>
        </div>
        <div className="rounded-lg border divide-y">
          {items.map((item) => (
            <div key={item.label} className="flex items-center justify-between px-4 py-2.5 text-sm">
              <span className="font-medium text-foreground">{item.label}</span>
              <div className="flex items-center gap-2">
                <span className="font-mono text-muted-foreground">{String(item.value)}</span>
                <Button variant="ghost" size="sm" onClick={() => { navigator.clipboard.writeText(String(item.value)); toast.success("Copied!"); }}>Copy</Button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <HowToUseSection steps={["View the current live Unix timestamp", "Copy any format you need", "Use in your applications"]} />
      <FAQSection toolName="Unix Time Converter" />
      <RelatedToolsGrid currentToolHref="/unix-time-converter" />
    </ToolPageLayout>
  );
};

export default UnixTimeConverter;
