// Phase 8 | Canonical payment state machine.
//
// Provider state strings are mapped INTO these states by each adapter. The
// machine is the single authority on which transitions are legal, so a late,
// duplicated or out-of-order webhook can never walk a captured payment
// backwards into `pending`.

import type { PaymentStatus } from "./types.ts";

export const TERMINAL: ReadonlySet<PaymentStatus> = new Set<PaymentStatus>([
  "failed", "cancelled", "refunded",
]);

/** Legal forward transitions. Anything absent is rejected. */
const ALLOWED: Record<PaymentStatus, PaymentStatus[]> = {
  created: ["pending", "requires_action", "authorized", "capturing", "captured", "failed", "cancelled"],
  pending: ["requires_action", "authorized", "capturing", "captured", "failed", "cancelled"],
  requires_action: ["pending", "authorized", "capturing", "captured", "failed", "cancelled"],
  authorized: ["capturing", "captured", "cancelled", "failed"],
  capturing: ["captured", "failed"],
  captured: ["partially_refunded", "refunded", "disputed", "chargeback"],
  partially_refunded: ["partially_refunded", "refunded", "disputed", "chargeback"],
  refunded: ["disputed", "chargeback"],
  disputed: ["chargeback", "captured", "refunded"],
  chargeback: ["captured", "refunded"],
  failed: [],
  cancelled: [],
};

/** Monotonic rank used to reject stale webhook ordering within a branch. */
const RANK: Record<PaymentStatus, number> = {
  created: 0,
  pending: 1,
  requires_action: 2,
  authorized: 3,
  capturing: 4,
  captured: 5,
  partially_refunded: 6,
  refunded: 7,
  disputed: 8,
  chargeback: 9,
  failed: 10,
  cancelled: 10,
};

export interface TransitionResult {
  allowed: boolean;
  next: PaymentStatus;
  reason?: string;
  /** True when the event is simply older than current state, not an error. */
  stale?: boolean;
}

export function canTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  if (from === to) return true;
  return (ALLOWED[from] ?? []).includes(to);
}

export function transition(from: PaymentStatus, to: PaymentStatus): TransitionResult {
  if (from === to) return { allowed: true, next: from };
  if (canTransition(from, to)) return { allowed: true, next: to };
  if (RANK[to] < RANK[from]) {
    return { allowed: false, next: from, stale: true, reason: `stale_transition:${from}->${to}` };
  }
  return { allowed: false, next: from, reason: `illegal_transition:${from}->${to}` };
}

export const isTerminal = (s: PaymentStatus): boolean => TERMINAL.has(s);

/**
 * Refund state is derived from amounts, never from a provider label alone.
 * A provider that reports "refunded" on a partial refund is corrected here.
 */
export function refundStatusFor(
  capturedMinor: bigint,
  refundedMinor: bigint,
  current: PaymentStatus,
): PaymentStatus {
  if (refundedMinor <= 0n) return current;
  if (capturedMinor > 0n && refundedMinor >= capturedMinor) return "refunded";
  return "partially_refunded";
}

/**
 * A payment is only "money collected" when the provider confirmed capture.
 * Reaching the provider is never sufficient.
 */
export const isCollected = (s: PaymentStatus): boolean =>
  s === "captured" || s === "partially_refunded" || s === "refunded" ||
  s === "disputed" || s === "chargeback";
