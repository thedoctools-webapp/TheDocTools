/**
 * Activation cohort tracking (D+60).
 *
 * Activation is defined as: user completed >= 2 tool runs across >= 2
 * different categories within a rolling 7-day window. Persisted in
 * localStorage so it works for anonymous users too | when they sign up we
 * can migrate the cohort marker to their account.
 */
const STORAGE_KEY = "doctools:activation:v1";
const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

interface RunRecord {
  category: string;
  ts: number;
}

interface ActivationState {
  runs: RunRecord[];
  activatedAt?: number;
}

function read(): ActivationState {
  if (typeof window === "undefined") return { runs: [] };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { runs: [] };
    return JSON.parse(raw) as ActivationState;
  } catch {
    return { runs: [] };
  }
}

function write(state: ActivationState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage full or blocked | non-fatal
  }
}

export function recordActivationRun(category: string): { activated: boolean; justActivated: boolean } {
  const now = Date.now();
  const state = read();
  const fresh = state.runs.filter((r) => now - r.ts <= WINDOW_MS);
  fresh.push({ category, ts: now });

  const uniqueCats = new Set(fresh.map((r) => r.category));
  const isActivatedNow = fresh.length >= 2 && uniqueCats.size >= 2;
  const wasActivated = Boolean(state.activatedAt);

  const next: ActivationState = {
    runs: fresh.slice(-20),
    activatedAt: state.activatedAt ?? (isActivatedNow ? now : undefined),
  };
  write(next);

  return {
    activated: isActivatedNow || wasActivated,
    justActivated: isActivatedNow && !wasActivated,
  };
}

export function isActivated(): boolean {
  return Boolean(read().activatedAt);
}

export function getActivationRuns(): RunRecord[] {
  return read().runs;
}
