// Tenant custom-domain TXT verification lifecycle.
// - POST { domain_id }         -> re-check one domain now (admin or service role).
// - POST { poll: true }        -> sweep all pending domains (invoked by pg_cron).
// Uses DNS-over-HTTPS (Cloudflare) so we don't need a resolver binary.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { requirePlatformAdminRequest } from "../_shared/authz.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

interface DomainRow {
  id: string;
  domain: string;
  verification_token: string | null;
  attempts: number;
  is_verified: boolean;
}

async function lookupTxt(host: string): Promise<string[]> {
  const url = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=TXT`;
  const res = await fetch(url, { headers: { accept: "application/dns-json" } });
  if (!res.ok) throw new Error(`dns ${res.status}`);
  const body = await res.json();
  const answers: { data?: string }[] = body?.Answer ?? [];
  return answers
    .map((a) => (a.data ?? "").replace(/^"|"$/g, "").replace(/""/g, ""))
    .filter(Boolean);
}

async function checkOne(admin: ReturnType<typeof createClient>, row: DomainRow) {
  const host = `_doctools.${row.domain}`;
  const expected = row.verification_token ?? "";
  let status = "failed";
  let error: string | null = null;
  let verified = false;
  try {
    if (!expected) throw new Error("missing verification_token");
    const records = await lookupTxt(host);
    if (records.some((r) => r.includes(expected))) {
      status = "verified";
      verified = true;
    } else {
      status = "pending";
      error = `TXT record not found on ${host}`;
    }
  } catch (e) {
    error = e instanceof Error ? e.message : String(e);
  }

  await admin
    .from("tenant_domains")
    .update({
      verification_status: status,
      is_verified: verified || row.is_verified,
      last_checked_at: new Date().toISOString(),
      verified_at: verified ? new Date().toISOString() : null,
      attempts: (row.attempts ?? 0) + 1,
      last_error: error,
    })
    .eq("id", row.id);

  return { id: row.id, status, verified, error };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const authDenied = await requirePlatformAdminRequest(req);
  if (authDenied) return authDenied;

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json({ error: "invalid_body" }, 400);
  }

  try {
    if (body.poll === true) {
      if (body.domain_id !== undefined) return json({ error: "invalid_body" }, 400);
      const { data: rows } = await admin
        .from("tenant_domains")
        .select("id, domain, verification_token, attempts, is_verified")
        .in("verification_status", ["pending", "failed"])
        .lt("attempts", 288) // ~24h at 5-min cadence
        .limit(50);
      const results = [];
      for (const r of (rows ?? []) as DomainRow[]) results.push(await checkOne(admin, r));
      return json({ checked: results.length, results });
    }

    const domainId = body?.domain_id;
    if (typeof domainId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(domainId)) {
      return json({ error: "valid_domain_id_required" }, 400);
    }
    const { data: row, error } = await admin
      .from("tenant_domains")
      .select("id, domain, verification_token, attempts, is_verified")
      .eq("id", domainId)
      .maybeSingle();
    if (error || !row) {
      return json({ error: "not_found" }, 404);
    }
    const result = await checkOne(admin, row as DomainRow);
    return json(result);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "verification_failed" }, 500);
  }
});

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "content-type": "application/json" },
  });
}
