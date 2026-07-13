// Wave 2 | Authorization client SDK
// Batched, cached permission checks against the authz-decide edge function.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export type AuthzCheck = {
  permission: string;
  resource?: Record<string, unknown>;
  context?: Record<string, unknown>;
};

export type AuthzDecision = {
  permission: string;
  allow: boolean;
  reason: string;
  cached: boolean;
};

type CacheEntry = { decision: AuthzDecision; expires: number };
const memo = new Map<string, CacheEntry>();
const CLIENT_TTL_MS = 30_000;

function keyOf(orgId: string | null | undefined, c: AuthzCheck): string {
  return JSON.stringify({ o: orgId ?? null, p: c.permission, r: c.resource ?? {} });
}

let pending: {
  timer: ReturnType<typeof setTimeout> | null;
  orgId: string | null;
  queue: Array<{ check: AuthzCheck; resolve: (d: AuthzDecision) => void; reject: (e: unknown) => void }>;
} = { timer: null, orgId: null, queue: [] };

async function flush() {
  const batch = pending.queue;
  const orgId = pending.orgId;
  pending = { timer: null, orgId: null, queue: [] };
  if (batch.length === 0) return;
  try {
    const { data, error } = await supabase.functions.invoke("authz-decide", {
      body: { checks: batch.map((b) => b.check), org_id: orgId ?? undefined },
    });
    if (error) throw error;
    const decisions: AuthzDecision[] = (data?.decisions ?? []) as AuthzDecision[];
    batch.forEach((b, i) => {
      const d = decisions[i] ?? { permission: b.check.permission, allow: false, reason: "no_response", cached: false };
      memo.set(keyOf(orgId, b.check), { decision: d, expires: Date.now() + CLIENT_TTL_MS });
      b.resolve(d);
    });
  } catch (err) {
    batch.forEach((b) => b.reject(err));
  }
}

export async function authzCheck(check: AuthzCheck, orgId?: string | null): Promise<AuthzDecision> {
  const k = keyOf(orgId, check);
  const hit = memo.get(k);
  if (hit && hit.expires > Date.now()) return hit.decision;

  return new Promise<AuthzDecision>((resolve, reject) => {
    if (pending.orgId !== null && pending.orgId !== (orgId ?? null) && pending.queue.length > 0) {
      flush();
    }
    pending.orgId = orgId ?? null;
    pending.queue.push({ check, resolve, reject });
    if (!pending.timer) {
      pending.timer = setTimeout(flush, 20);
    }
  });
}

export async function authzCheckMany(checks: AuthzCheck[], orgId?: string | null): Promise<AuthzDecision[]> {
  return Promise.all(checks.map((c) => authzCheck(c, orgId)));
}

export function clearAuthzCache() {
  memo.clear();
}

// React hook — reactive single check
export function useAuthzCheck(check: AuthzCheck | null, orgId?: string | null) {
  const [decision, setDecision] = useState<AuthzDecision | null>(null);
  const [loading, setLoading] = useState<boolean>(!!check);
  useEffect(() => {
    let alive = true;
    if (!check) { setDecision(null); setLoading(false); return; }
    setLoading(true);
    authzCheck(check, orgId)
      .then((d) => { if (alive) { setDecision(d); setLoading(false); } })
      .catch(() => { if (alive) { setDecision({ permission: check.permission, allow: false, reason: "error", cached: false }); setLoading(false); } });
    return () => { alive = false; };
  }, [check?.permission, JSON.stringify(check?.resource ?? {}), orgId]);
  return { allow: decision?.allow ?? false, reason: decision?.reason, loading, decision };
}

// Auth state listener — clear cache on sign in/out
supabase.auth.onAuthStateChange(() => clearAuthzCache());
