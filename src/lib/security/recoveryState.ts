// Tracks whether this browser tab arrived through a verified password
// recovery link. Only the sign-in service's own PASSWORD_RECOVERY event marks
// it, never the page address, so typing /reset-password does not open the form.

const KEY = "doctools:password-recovery";
export const RECOVERY_MAX_AGE_MS = 60 * 60 * 1000;

let memory: number | null = null;
const listeners = new Set<() => void>();

function read(): number | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (raw === null) return memory;
    const at = Number(raw);
    return Number.isFinite(at) ? at : null;
  } catch {
    return memory;
  }
}

function write(at: number | null): void {
  memory = at;
  try {
    if (at === null) window.sessionStorage.removeItem(KEY);
    else window.sessionStorage.setItem(KEY, String(at));
  } catch {
    // Storage unavailable: the in-memory value still covers this page load.
  }
  listeners.forEach((l) => l());
}

export function markRecovery(now = Date.now()): void {
  write(now);
}

export function clearRecovery(): void {
  write(null);
}

export function isRecoveryActive(now = Date.now()): boolean {
  const at = read();
  return at !== null && now >= at && now - at <= RECOVERY_MAX_AGE_MS;
}

export function subscribeRecovery(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
