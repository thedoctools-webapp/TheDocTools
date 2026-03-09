import { useState, useRef, useEffect } from "react";
import { Timer, Play, Pause, RotateCcw, Flag } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";

const Stopwatch = () => {
  const [time, setTime] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [laps, setLaps] = useState<number[]>([]);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isRunning) {
      intervalRef.current = setInterval(() => setTime((t) => t + 10), 10);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [isRunning]);

  const formatTime = (ms: number) => {
    const minutes = Math.floor(ms / 60000);
    const seconds = Math.floor((ms % 60000) / 1000);
    const centiseconds = Math.floor((ms % 1000) / 10);
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}`;
  };

  const reset = () => {
    setTime(0);
    setIsRunning(false);
    setLaps([]);
  };

  const addLap = () => {
    setLaps((prev) => [time, ...prev]);
  };

  return (
    <UtilityToolLayout
      title="Stopwatch"
      description="Start, pause, reset controls with lap times"
      icon={Timer}
      colorClass="bg-red-500"
    >
      <div className="flex flex-col items-center gap-8">
        <div className="rounded-2xl border bg-card p-12 shadow-sm">
          <p className="text-6xl font-mono font-bold tabular-nums text-foreground">{formatTime(time)}</p>
        </div>

        <div className="flex gap-4">
          <Button size="lg" variant="outline" onClick={reset}>
            <RotateCcw className="h-5 w-5" /> Reset
          </Button>
          <Button size="lg" variant="outline" onClick={addLap} disabled={!isRunning && time === 0}>
            <Flag className="h-5 w-5" /> Lap
          </Button>
          <Button size="lg" onClick={() => setIsRunning(!isRunning)}>
            {isRunning ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
            {isRunning ? "Pause" : "Start"}
          </Button>
        </div>

        {laps.length > 0 && (
          <div className="w-full max-w-md rounded-xl border bg-card p-4">
            <h3 className="mb-3 font-semibold">Lap Times</h3>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {laps.map((lap, i) => (
                <div key={i} className="flex justify-between rounded bg-muted px-3 py-2">
                  <span className="text-muted-foreground">Lap {laps.length - i}</span>
                  <span className="font-mono">{formatTime(lap)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </UtilityToolLayout>
  );
};

export default Stopwatch;
