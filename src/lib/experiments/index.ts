// Phase 13 | Experimentation SDK — deterministic hash-based variant assignment
// with sticky per-session storage and exposure tracking via analytics.
import { supabase } from "@/integrations/supabase/client";
import { track } from "@/lib/analytics/track";

type Variant = { key: string; weight: number };
type Experiment = {
  id: string;
  key: string;
  status: string;
  variants: Variant[];
  traffic_allocation: number;
};

const cache = new Map<string, string | null>(); // key -> variant (or null = excluded)
const inflight = new Map<string, Promise<string | null>>();

function sessionId(): string {
  try {
    let sid = sessionStorage.getItem("dt_sid");
    if (!sid) {
      sid = crypto.randomUUID();
      sessionStorage.setItem("dt_sid", sid);
    }
    return sid;
  } catch {
    return "anon";
  }
}

// FNV-1a 32-bit hash → [0,1)
function hash01(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return ((h >>> 0) % 100000) / 100000;
}

function pickVariant(exp: Experiment, sid: string): string | null {
  const bucket = hash01(`${exp.key}:${sid}`);
  if (bucket >= exp.traffic_allocation) return null;
  const rebucket = hash01(`${exp.key}:v:${sid}`);
  const total = exp.variants.reduce((s, v) => s + (v.weight || 0), 0) || 1;
  let acc = 0;
  for (const v of exp.variants) {
    acc += (v.weight || 0) / total;
    if (rebucket < acc) return v.key;
  }
  return exp.variants[exp.variants.length - 1]?.key ?? null;
}

export async function getVariant(key: string): Promise<string | null> {
  if (cache.has(key)) return cache.get(key)!;
  if (inflight.has(key)) return inflight.get(key)!;
  const p = (async () => {
    try {
      const { data, error } = await supabase
        .from("experiments")
        .select("id,key,status,variants,traffic_allocation")
        .eq("key", key)
        .maybeSingle();
      if (error || !data || data.status !== "running") {
        cache.set(key, null);
        return null;
      }
      const exp = data as unknown as Experiment;
      const sid = sessionId();
      const variant = pickVariant(exp, sid);
      cache.set(key, variant);
      if (variant) {
        const { data: user } = await supabase.auth.getUser();
        // Record sticky assignment (idempotent via unique index)
        supabase
          .from("experiment_assignments")
          .insert({
            experiment_id: exp.id,
            session_id: sid,
            user_id: user?.user?.id ?? null,
            variant,
          })
          .then(() => {}, () => {});
        track("experiment_exposure", { experiment: key, variant });
      }
      return variant;
    } catch {
      cache.set(key, null);
      return null;
    }
  })();
  inflight.set(key, p);
  const result = await p;
  inflight.delete(key);
  return result;
}

export function trackConversion(experimentKey: string, metric = "conversion", value?: number) {
  track("experiment_conversion", { experiment: experimentKey, metric, value });
}
