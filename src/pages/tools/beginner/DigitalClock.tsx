import { useState, useEffect } from "react";
import { Clock } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";

const DigitalClock = () => {
  const [time, setTime] = useState(new Date());
  const [is24Hour, setIs24Hour] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTime = () => {
    let hours = time.getHours();
    const minutes = String(time.getMinutes()).padStart(2, "0");
    const seconds = String(time.getSeconds()).padStart(2, "0");
    
    if (!is24Hour) {
      const period = hours >= 12 ? "PM" : "AM";
      hours = hours % 12 || 12;
      return { time: `${hours}:${minutes}:${seconds}`, period };
    }
    return { time: `${String(hours).padStart(2, "0")}:${minutes}:${seconds}`, period: "" };
  };

  const formatDate = () => {
    return time.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const { time: displayTime, period } = formatTime();

  return (
    <UtilityToolLayout
      title="Digital Clock"
      description="Live time and date display with 12/24hr toggle"
      icon={Clock}
      colorClass="bg-indigo-500"
    >
      <div className="flex flex-col items-center gap-8">
        <div className="rounded-2xl border bg-card p-12 shadow-sm text-center">
          <div className="flex items-baseline justify-center gap-2">
            <p className="text-7xl font-mono font-bold tabular-nums text-foreground">{displayTime}</p>
            {period && <span className="text-2xl font-semibold text-muted-foreground">{period}</span>}
          </div>
          <p className="mt-4 text-xl text-muted-foreground">{formatDate()}</p>
        </div>

        <Button variant="outline" onClick={() => setIs24Hour(!is24Hour)}>
          Switch to {is24Hour ? "12-hour" : "24-hour"} format
        </Button>
      </div>
    </UtilityToolLayout>
  );
};

export default DigitalClock;
