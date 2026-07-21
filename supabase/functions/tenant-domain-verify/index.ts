// Tenant custom-domain TXT verification lifecycle.
// - POST { domain_id }         -> re-check one domain now (admin or service role).
// - POST { poll: true }        -> sweep all pending domains (invoked by pg_cron).
// Uses DNS-over-HTTPS (Cloudflare) so we don't need a resolver binary.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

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

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE, { auth: { persistSession: false } });
  const body = await req.json().catch(() => ({}));

  try {
    if (body?.poll) {
      const { data: rows } = await admin
        .from("tenant_domains")
        .select("id, domain, verification_token, attempts, is_verified")
        .in("verification_status", ["pending", "failed"])
        .lt("attempts", 288) // ~24h at 5-min cadence
        .limit(50);
      const results = [];
      for (const r of (rows ?? []) as DomainRow[]) results.push(await checkOne(admin, r));
      return new Response(JSON.stringify({ checked: results.length, results }), {
        headers: { ...corsHeaders, "content-type": "application/json" },
      });
    }

    const domainId = body?.domain_id;
    if (!domainId) {
      return new Response(JSON.stringify({ error: "domain_id required" }), {
        status: 400,
        headers: { ...corsHeaders, "content-type": "application/json" },
      });
    }
    const { data: row, error } = await admin
      .from("tenant_domains")
      .select("id, domain, verification_token, attempts, is_verified")
      .eq("id", domainId)
      .maybeSingle();
    if (error || !row) {
      return new Response(JSON.stringify({ error: "not found" }), {
        status: 404,
        headers: { ...corsHeaders, "content-type": "application/json" },
      });
    }
    const result = await checkOne(admin, row as DomainRow);
    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : String(e) }), {
      status: 500,
      headers: { ...corsHeaders, "content-type": "application/json" },
    });
  }
});
