import { useEffect, useState } from "react";
import type { RegexInput, RegexOutcome } from "./regexRun";
import { runRegexInWorker } from "./regexWorker";

/** Live result of a typed pattern while the user edits; null while it is being worked out or when switched off. */
export function useRegexRun(input: RegexInput, enabled: boolean): RegexOutcome | null {
  const { pattern, flags, text, replacement = "" } = input;
  const key = `${pattern}\u0000${flags}\u0000${text}\u0000${replacement}`;
  const [state, setState] = useState<{ key: string; outcome: RegexOutcome } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void runRegexInWorker({ pattern, flags, text, replacement }, 500, controller.signal).then((outcome) => { if (!controller.signal.aborted) setState({ key, outcome }); });
    }, 150);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [enabled, flags, pattern, replacement, text, key]);
  return enabled && state?.key === key ? state.outcome : null;
}
