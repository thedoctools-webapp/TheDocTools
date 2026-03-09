import { Plus, Minus, RotateCcw, Hash } from "lucide-react";
import UtilityToolLayout from "@/components/UtilityToolLayout";
import { Button } from "@/components/ui/button";
import { useLocalStorage } from "@/hooks/useLocalStorage";

const CounterApp = () => {
  const [count, setCount] = useLocalStorage("counter-app-value", 0);

  return (
    <UtilityToolLayout
      title="Counter App"
      description="Increment, decrement, reset with local persistence"
      icon={Hash}
      colorClass="bg-emerald-500"
    >
      <div className="flex flex-col items-center gap-8">
        <div className="rounded-2xl border bg-card p-12 shadow-sm">
          <p className="text-8xl font-bold tabular-nums text-foreground">{count}</p>
        </div>
        <div className="flex gap-4">
          <Button size="lg" variant="outline" onClick={() => setCount((c) => c - 1)}>
            <Minus className="h-5 w-5" />
            Decrement
          </Button>
          <Button size="lg" variant="outline" onClick={() => setCount(0)}>
            <RotateCcw className="h-5 w-5" />
            Reset
          </Button>
          <Button size="lg" onClick={() => setCount((c) => c + 1)}>
            <Plus className="h-5 w-5" />
            Increment
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">Value persists across sessions</p>
      </div>
    </UtilityToolLayout>
  );
};

export default CounterApp;
