import { useEffect, useState, useCallback } from "react";
import { RefreshCw, CheckCircle2, AlertCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type CheckStatus = "ok" | "down" | "checking";
type Check = { name: string; status: CheckStatus; detail?: string };

const CACHE_KEY = "doctools:health";
const TTL = 60_000;

// Errors that are known to be transient in the Lovable preview iframe or
// during HMR/auth-lock contention. We retry once before declaring a check
// "down" so the health strip does not surface benign hiccups.
const TRANSIENT_PATTERNS = [
  "failed to fetch",
  "load failed",
  "lock broken",
  "aborterror",
  "networkerror",
  "the operation was aborted",
];

const isTransient = (msg: string | undefined) => {
  if (!msg) return false;
  const m = msg.toLowerCase();
  return TRANSIENT_PATTERNS.some((p) => m.includes(p));
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const withRetry = async <T,>(fn: () => Promise<{ ok: boolean; detail?: string; value?: T }>) => {
  let last = await fn();
  if (!last.ok && isTransient(last.detail)) {
    await sleep(400);
    last = await fn();
  }
  return last;
};

const runChecks = async (): Promise<Check[]> => {
  const results: Check[] = [];

  // seo_metadata anon read
  const seo = await withRetry(async () => {
    try {
      const { error } = await supabase.from("seo_metadata").select("path").eq("is_active", true).limit(1);
      return { ok: !error, detail: error?.message };
    } catch (e) {
      return { ok: false, detail: (e as Error).message };
    }
  });
  results.push({ name: "SEO metadata", status: seo.ok ? "ok" : "down", detail: seo.ok ? undefined : seo.detail });

  // public config
  const cfg = await withRetry(async () => {
    try {
      const { error } = await supabase.rpc("get_public_config", { _key: "site" });
      return { ok: !error, detail: error?.message };
    } catch (e) {
      return { ok: false, detail: (e as Error).message };
    }
  });
  results.push({ name: "Site config", status: cfg.ok ? "ok" : "down", detail: cfg.ok ? undefined : cfg.detail });

  // static asset
  const stat = await withRetry(async () => {
    try {
      const res = await fetch("/manifest.json", { cache: "no-store" });
      return { ok: res.ok, detail: res.ok ? undefined : `HTTP ${res.status}` };
    } catch (e) {
      return { ok: false, detail: (e as Error).message };
    }
  });
  results.push({ name: "Static assets", status: stat.ok ? "ok" : "down", detail: stat.ok ? undefined : stat.detail });

  return results;
};

const HealthCheckStrip = () => {
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [loading, setLoading] = useState(false);

  const run = useCallback(async (force = false) => {
    let hasFreshCache = false;
    if (!force) {
      try {
        const raw = sessionStorage.getItem(CACHE_KEY);
        if (raw) {
          const { at, checks: cached } = JSON.parse(raw);
          // Stale-while-revalidate: render cached results immediately, then
          // revalidate in the background if the entry is older than TTL.
          setChecks(cached);
          hasFreshCache = Date.now() - at < TTL;
          if (hasFreshCache) return;
        }
      } catch { /* ignore malformed cache */ }
    }
    if (force) setLoading(true);
    const result = await runChecks();
    setLoading(false);
    setChecks(result);
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), checks: result })); } catch { /* sessionStorage may be unavailable */ }
  }, []);

  useEffect(() => { run(); }, [run]);

  if (!checks || checks.every((c) => c.status === "ok")) return null;

  return (
    <div className="mx-auto my-4 max-w-3xl rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 font-medium">
          <AlertCircle className="h-4 w-4 text-destructive" />
          Some services are degraded
        </div>
        <button
          onClick={() => run(true)}
          disabled={loading}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> Retry
        </button>
      </div>
      <ul className="space-y-1 text-xs">
        {checks.map((c) => (
          <li key={c.name} className="flex items-center gap-2">
            {c.status === "ok" ? (
              <CheckCircle2 className="h-3.5 w-3.5 text-success" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
            )}
            <span className="font-medium">{c.name}</span>
            {c.detail && <span className="text-muted-foreground truncate">| {c.detail}</span>}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default HealthCheckStrip;
