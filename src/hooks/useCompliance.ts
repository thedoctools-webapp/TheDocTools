// Volume 12 | React hook wrapping the trust-api edge function and the
// compliance service layer. Powers the /trust DSR form, dashboard status
// tracking, and admin evidence/legal-hold flows.
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { dsr as dsrSvc, evidence, legal_holds, trust } from "@/lib/compliance";
import { fetchDownloadObjectUrl } from "@/lib/files/download";

type DsrKind = "access" | "erasure" | "rectification" | "portability";

async function callTrust<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  const { data: session } = await supabase.auth.getSession();
  const token = session.session?.access_token;
  const { data, error } = await supabase.functions.invoke(`trust-api/${path}`, {
    method: (init?.method as any) ?? "GET",
    body: init?.body ? JSON.parse(init.body as string) : undefined,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (error) throw error;
  return data as T;
}

export function useTrustSnapshot() {
  const [snapshot, setSnapshot] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    trust.snapshot()
      .then((s) => !cancelled && setSnapshot(s))
      .catch(() => !cancelled && setSnapshot(null))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, []);
  return { snapshot, loading };
}

export function useDsr() {
  const file = useCallback(
    (input: { subject_email: string; kind: DsrKind; region?: string; notes?: string }) =>
      callTrust<{ request: { id: string; status: string } }>("dsr", {
        method: "POST", body: JSON.stringify(input),
      }),
    [],
  );

  const track = useCallback(
    (id: string) => callTrust<{ request: any; exports: any[] }>(`dsr/${id}`),
    [],
  );

  const transition = useCallback(
    (id: string, status: "verified" | "in_progress" | "completed" | "failed" | "rejected") =>
      callTrust<{ ok: true; status: string }>(`dsr/${id}/transition`, {
        method: "POST", body: JSON.stringify({ status }),
      }),
    [],
  );

  const downloadExport = useCallback(
    async (id: string) => {
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error || !session?.access_token) throw new Error("not_authenticated");
      return fetchDownloadObjectUrl(`trust-api/export/${id}`, undefined, session.access_token, "GET");
    },
    [],
  );

  return { file, track, transition, downloadExport, listAdmin: dsrSvc.list };
}

export function useEvidence() {
  const download = useCallback(
    (id: string) => callTrust<any>(`evidence/${id}`),
    [],
  );
  return { list: evidence.list, record: evidence.record, download };
}

export function useLegalHolds() {
  const place = useCallback(
    (input: { scope: string; subject_id?: string; reason: string; citation?: string }) =>
      callTrust<{ hold: any }>("legal-holds", {
        method: "POST", body: JSON.stringify(input),
      }),
    [],
  );
  const release = useCallback(
    (id: string, reason: string) =>
      callTrust<{ ok: true }>(`legal-holds/${id}/release`, {
        method: "POST", body: JSON.stringify({ reason }),
      }),
    [],
  );
  return { list: legal_holds.list, place, release };
}
