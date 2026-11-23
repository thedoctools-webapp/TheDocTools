import { useEffect, useState } from "react";
import type { RegexEvaluationInput, RegexEvaluationResult } from "@/lib/regexEvaluation";

export type RegexEvaluationStatus = "idle" | "running" | "complete" | "timeout" | "error";

export interface RegexEvaluationState {
  status: RegexEvaluationStatus;
  result: RegexEvaluationResult | null;
}

interface StoredRegexEvaluationState extends RegexEvaluationState {
  requestKey: string;
}

const WORKER_TIMEOUT_MS = 500;

function idleResult(text: string): RegexEvaluationResult {
  return {
    matches: [],
    error: "",
    highlighted: text,
    replaceResult: text,
    count: 0,
    truncated: false,
  };
}

export function useRegexEvaluation(input: RegexEvaluationInput, enabled: boolean): RegexEvaluationState {
  const { pattern, flags, text, replacement = "" } = input;
  const requestKey = `${pattern}\u0000${flags}\u0000${text}\u0000${replacement}`;
  const [state, setState] = useState<StoredRegexEvaluationState>({
    status: "idle",
    result: null,
    requestKey: "",
  });

  useEffect(() => {
    if (!enabled) {
      setState({ status: "idle", result: idleResult(text), requestKey });
      return;
    }

    setState({ status: "running", result: null, requestKey });
    let worker: Worker;
    try {
      worker = new Worker(new URL("../workers/regex-evaluator.worker.ts", import.meta.url), { type: "module" });
    } catch {
      setState({
        status: "error",
        result: { ...idleResult(text), error: "This browser could not start the safe pattern checker." },
        requestKey,
      });
      return;
    }

    let settled = false;
    const timeout = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.terminate();
      setState({
        status: "timeout",
        result: { ...idleResult(text), error: "This pattern took too long. Simplify it and try again." },
        requestKey,
      });
    }, WORKER_TIMEOUT_MS);

    worker.onmessage = (event: MessageEvent<RegexEvaluationResult>) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      worker.terminate();
      setState({ status: "complete", result: event.data, requestKey });
    };
    worker.onerror = (event) => {
      event.preventDefault();
      if (settled) return;
      settled = true;
      window.clearTimeout(timeout);
      worker.terminate();
      setState({
        status: "error",
        result: { ...idleResult(text), error: "The pattern could not be checked safely." },
        requestKey,
      });
    };
    worker.postMessage({ pattern, flags, text, replacement });

    return () => {
      settled = true;
      window.clearTimeout(timeout);
      worker.terminate();
    };
  }, [enabled, flags, pattern, replacement, requestKey, text]);

  if (!enabled) return { status: "idle", result: idleResult(text) };
  return state.requestKey === requestKey ? state : { status: "running", result: null };
}