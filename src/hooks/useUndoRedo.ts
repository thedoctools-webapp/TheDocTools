// Wave J - Undo/redo stack hook. Small history primitive that pages with
// destructive edits (RedactPdf, EditPdf, ImageCropper, OrganizePages) can
// use to standardize their undo/redo behavior without each rolling their
// own stack. Bounded by `limit` to keep memory sane on large blobs.
import { useCallback, useRef, useState } from "react";

interface UseUndoOptions {
  limit?: number;
}

export function useUndoRedo<T>(initial: T, { limit = 50 }: UseUndoOptions = {}) {
  const [state, setState] = useState<T>(initial);
  const past = useRef<T[]>([]);
  const future = useRef<T[]>([]);

  const set = useCallback(
    (updater: T | ((prev: T) => T)) => {
      setState((prev) => {
        const next = typeof updater === "function" ? (updater as (p: T) => T)(prev) : updater;
        if (Object.is(next, prev)) return prev;
        past.current.push(prev);
        if (past.current.length > limit) past.current.shift();
        future.current = [];
        return next;
      });
    },
    [limit],
  );

  const undo = useCallback(() => {
    setState((current) => {
      const prev = past.current.pop();
      if (prev === undefined) return current;
      future.current.push(current);
      return prev;
    });
  }, []);

  const redo = useCallback(() => {
    setState((current) => {
      const next = future.current.pop();
      if (next === undefined) return current;
      past.current.push(current);
      return next;
    });
  }, []);

  const reset = useCallback(
    (value: T) => {
      past.current = [];
      future.current = [];
      setState(value);
    },
    [],
  );

  return {
    state,
    set,
    undo,
    redo,
    reset,
    canUndo: past.current.length > 0,
    canRedo: future.current.length > 0,
  };
}
