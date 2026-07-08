// Global aria-live announcer for tool completion / status messages.
// Screen readers announce updates to the polite region rendered by
// <ToolAnnouncer /> in ToolPageLayout.
import { useSyncExternalStore } from "react";

let message = "";
const listeners = new Set<() => void>();

export function announce(msg: string) {
  // Force a change even if the same text is announced twice.
  message = message === msg ? msg + " " : msg;
  listeners.forEach((l) => l());
}

export function subscribeAnnouncer(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function getAnnouncement() {
  return message;
}

export function useAnnouncement() {
  return useSyncExternalStore(subscribeAnnouncer, getAnnouncement, getAnnouncement);
}
