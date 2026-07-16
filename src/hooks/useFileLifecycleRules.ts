import { useCallback, useEffect, useState } from "react";
import {
  listLifecycleRules,
  upsertLifecycleRule,
  setLifecycleRuleActive,
  deleteLifecycleRule,
  runLifecycleTick,
  type FileLifecycleRule,
  type LifecycleRuleInput,
} from "@/lib/files/lifecycle";

export function useFileLifecycleRules() {
  const [rules, setRules] = useState<FileLifecycleRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRules(await listLifecycleRules());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const save = useCallback(async (input: LifecycleRuleInput) => {
    setBusy(true);
    try {
      const r = await upsertLifecycleRule(input);
      await refresh();
      return r;
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  const toggle = useCallback(async (id: string, active: boolean) => {
    await setLifecycleRuleActive(id, active);
    await refresh();
  }, [refresh]);

  const remove = useCallback(async (id: string) => {
    await deleteLifecycleRule(id);
    await refresh();
  }, [refresh]);

  const tick = useCallback(async () => {
    setBusy(true);
    try {
      return await runLifecycleTick();
    } finally {
      setBusy(false);
    }
  }, []);

  return { rules, loading, error, busy, refresh, save, toggle, remove, tick };
}
