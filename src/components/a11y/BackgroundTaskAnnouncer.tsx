// Wave 10 | Global polite announcer for long-running background jobs
// (conversions, batch runs, exports). Any part of the app can dispatch:
//
//   window.dispatchEvent(new CustomEvent("bg-task:announce", { detail: "Compressing PDF 40%" }))
//
// The message is placed into a single aria-live="polite" region so screen
// readers announce progress without stealing focus from the current task.
// Complements sonner toasts (which are transient visual UI) with a stable,
// assistive-technology-friendly channel.
import { useEffect, useRef, useState } from "react";
import { LiveRegion } from "./LiveRegion";

export const BG_TASK_EVENT = "bg-task:announce";

export function announceBackgroundTask(message: string) {
  if (typeof window === "undefined" || !message) return;
  window.dispatchEvent(new CustomEvent(BG_TASK_EVENT, { detail: message }));
}

const BackgroundTaskAnnouncer = () => {
  const [message, setMessage] = useState("");
  const lastRef = useRef("");

  useEffect(() => {
    const onAnnounce = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (!detail || detail === lastRef.current) return;
      lastRef.current = detail;
      // Toggle empty first so SRs re-announce even for repeated phrasing.
      setMessage("");
      requestAnimationFrame(() => setMessage(detail));
    };
    window.addEventListener(BG_TASK_EVENT, onAnnounce);
    return () => window.removeEventListener(BG_TASK_EVENT, onAnnounce);
  }, []);

  return <LiveRegion politeness="polite" data-testid="bg-task-announcer">{message}</LiveRegion>;
};

export default BackgroundTaskAnnouncer;
