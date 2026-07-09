// Telemetry consent helper. Persists in localStorage as "granted" | "denied".
// Undefined means the user hasn't decided yet | the banner should appear.

import { useEffect, useState, useCallback } from "react";

const KEY = "dt_telemetry_consent";
export type ConsentState = "granted" | "denied" | undefined;

type Listener = (state: ConsentState) => void;
const listeners = new Set<Listener>();

export function getTelemetryConsent(): ConsentState {
  try {
    const v = localStorage.getItem(KEY);
    return v === "granted" || v === "denied" ? v : undefined;
  } catch {
    return undefined;
  }
}

export function setTelemetryConsent(state: "granted" | "denied") {
  try { localStorage.setItem(KEY, state); } catch { /* noop */ }
  listeners.forEach((l) => l(state));
}

export function isTelemetryAllowed(): boolean {
  // Default-allow only if user granted. Undecided or denied = no network.
  return getTelemetryConsent() === "granted";
}

export function useTelemetryConsent() {
  const [state, setState] = useState<ConsentState>(() => getTelemetryConsent());
  useEffect(() => {
    const l: Listener = (s) => setState(s);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  const grant = useCallback(() => setTelemetryConsent("granted"), []);
  const deny = useCallback(() => setTelemetryConsent("denied"), []);
  return { state, grant, deny };
}
