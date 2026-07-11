import { useEffect, useRef, useCallback } from "react";
import type { WorkerRequest, WorkerResponse } from "@/workers/heavyTask.worker";

// Thin request/response wrapper around the shared heavy-task worker.
// Guarantees the worker is terminated on unmount so we don't leak threads.
export function useHeavyTaskWorker() {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef<Map<string, { resolve: (v: unknown) => void; reject: (e: Error) => void }>>(new Map());

  useEffect(() => {
    const worker = new Worker(new URL("../workers/heavyTask.worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      const entry = pendingRef.current.get(msg.id);
      if (!entry) return;
      pendingRef.current.delete(msg.id);
      if (msg.ok === true) {
        entry.resolve(msg.result);
      } else {
        entry.reject(new Error(msg.error));
      }
    };

    return () => {
      worker.terminate();
      pendingRef.current.forEach((p) => p.reject(new Error("worker terminated")));
      pendingRef.current.clear();
      workerRef.current = null;
    };
  }, []);

  const run = useCallback(<T,>(op: DistributiveOmit<WorkerRequest, "id">): Promise<T> => {
    const worker = workerRef.current;
    if (!worker) return Promise.reject(new Error("worker not ready"));
    const id = crypto.randomUUID();
    return new Promise<T>((resolve, reject) => {
      pendingRef.current.set(id, { resolve: resolve as (v: unknown) => void, reject });
      worker.postMessage({ id, ...op } as WorkerRequest);
    });
  }, []);

  return { run };
}

type DistributiveOmit<T, K extends keyof any> = T extends any ? Omit<T, K> : never;
