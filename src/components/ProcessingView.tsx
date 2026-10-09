import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { cancelToolRun, isToolRunActive, subscribeToolRun } from "@/lib/toolCancel";

interface ProcessingViewProps {
  progress: number;
  message?: string;
}

const formatEta = (s: number) =>
  s < 60 ? `about ${Math.max(1, Math.round(s))}s left` : `about ${Math.round(s / 60)} min left`;

const ProcessingView = ({ progress, message = "Processing your PDF..." }: ProcessingViewProps) => {
  const active = useSyncExternalStore(subscribeToolRun, isToolRunActive, () => false);
  const startRef = useRef<number>(Date.now());
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const elapsed = (now - startRef.current) / 1000;
  const eta =
    elapsed >= 3 && progress >= 5 && progress < 100
      ? (elapsed * (100 - progress)) / progress
      : null;
  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-busy="true"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center gap-6 py-12"
    >
      <motion.div
        aria-hidden="true"
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}
      >
        <Loader2 className="h-12 w-12 text-primary" />
      </motion.div>
      <div className="w-full max-w-xs space-y-2">
        <Progress value={progress} className="h-2" aria-label={`${message} ${Math.round(progress)}% complete`} />
        <p className="text-center text-sm text-muted-foreground">{message}</p>
        {eta !== null && eta > 2 && (
          <p className="text-center text-xs text-muted-foreground" aria-hidden="true">
            {formatEta(eta)} | large files take longer
          </p>
        )}
        <span className="sr-only">{Math.round(progress)} percent complete</span>
      </div>
      {active && (
        <Button variant="outline" className="min-h-[44px]" onClick={cancelToolRun}>
          Cancel
        </Button>
      )}
    </motion.div>
  );
};

export default ProcessingView;
