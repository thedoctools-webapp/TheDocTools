import { useEffect, useState } from "react";
import { Clock, Copy } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import TextToolShell from "../text/TextToolShell";
import TimestampControls from "../timestamp-converter/Controls";
import config from "./tool.config";
import { DEFAULT_TIMESTAMP_OPTIONS, type TimestampOptions } from "./engine";

/** The device clock as Unix seconds, refreshed every second. It is not announced on each tick, which would flood a screen reader. */
function LiveUnixClock() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const seconds = Math.floor(now / 1000);
  const copy = async () => {
    try { await navigator.clipboard.writeText(String(seconds)); toast.success("Unix time copied"); } catch { toast.error("Clipboard access is unavailable"); }
  };
  return (
    <section aria-label="Current Unix time" className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-card p-4">
      <div>
        <p className="text-xs text-muted-foreground">Current Unix time in seconds, from this device's clock</p>
        <p className="font-mono text-3xl font-bold tabular-nums text-foreground" data-testid="live-unix-time">{seconds}</p>
        <p className="font-mono text-xs text-muted-foreground">{new Date(seconds * 1000).toISOString()}</p>
      </div>
      <Button type="button" variant="outline" className="h-11" onClick={() => void copy()}><Copy className="h-4 w-4" aria-hidden="true" /> Copy current time</Button>
    </section>
  );
}

export default function UnixTimeConverterTool() {
  return (
    <TextToolShell<TimestampOptions>
      config={config}
      icon={Clock}
      colorClass="bg-role-dev"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_TIMESTAMP_OPTIONS}
      actionLabel={(options) => (options.direction === "toTimestamp" ? "Convert to timestamp" : "Convert to date")}
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <LiveUnixClock />
          <TimestampControls options={options} setOptions={setOptions} />
        </div>
      )}
      specs={{ input: "Timestamp or date", output: "Conversion" }}
    />
  );
}
