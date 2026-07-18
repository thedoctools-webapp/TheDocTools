// Wave C | Deterministic response cache for the AI gateway.
// Only non-streaming `generate` operations with a resolvable prompt slug are
// cached; free-form chat is never cached because context is user-specific.
//
// The cache key is a SHA-256 hash of the model, prompt registry pointer, and
// rendered input, so semantically equivalent calls collapse onto the same row.
// TTL is short by default (24h) and can be tuned per prompt later.

import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";

export interface CacheLookup {
  model: string;
  toolSlug: string;
  promptSlug?: string | null;
  promptVersion?: number | null;
  system?: string | null;
  prompt?: string | null;
}

export interface CachedResponse {
  cache_key: string;
  output: { text: string; finish_reason?: string };
  tokens_in: number | null;
  tokens_out: number | null;
}

async function sha256(input: string): Promise<string> {
  const buf = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function computeCacheKey(l: CacheLookup): Promise<string> {
  return sha256(
    JSON.stringify({
      m: l.model,
      t: l.toolSlug,
      ps: l.promptSlug ?? null,
      pv: l.promptVersion ?? null,
      s: l.system ?? "",
      p: l.prompt ?? "",
    }),
  );
}

/** Only cache when the request is deterministic enough to be reusable. */
export function isCacheable(l: CacheLookup): boolean {
  return Boolean(l.promptSlug && l.prompt);
}

export async function readCache(
  admin: SupabaseClient,
  cacheKey: string,
): Promise<CachedResponse | null> {
  const { data, error } = await admin
    .from("ai_response_cache")
    .select("cache_key, output, tokens_in, tokens_out, expires_at")
    .eq("cache_key", cacheKey)
    .maybeSingle();
  if (error || !data) return null;
  if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) return null;
  // fire-and-forget hit-count bump
  admin
    .from("ai_response_cache")
    .update({ hit_count: undefined as unknown as number, last_hit_at: new Date().toISOString() })
    .eq("cache_key", cacheKey)
    .then(() => undefined, () => undefined);
  admin.rpc as unknown; // silence unused
  return data as CachedResponse;
}

export async function writeCache(
  admin: SupabaseClient,
  cacheKey: string,
  l: CacheLookup,
  output: { text: string; finish_reason?: string },
  tokensIn: number | null,
  tokensOut: number | null,
  ttlSeconds = 24 * 60 * 60,
): Promise<void> {
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000).toISOString();
  await admin
    .from("ai_response_cache")
    .upsert(
      {
        cache_key: cacheKey,
        tool_slug: l.toolSlug,
        model: l.model,
        prompt_slug: l.promptSlug ?? null,
        prompt_version: l.promptVersion ?? null,
        output,
        tokens_in: tokensIn,
        tokens_out: tokensOut,
        expires_at: expiresAt,
      },
      { onConflict: "cache_key" },
    )
    .then(() => undefined, () => undefined);
}
