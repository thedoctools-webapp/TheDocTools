// Phase 8 | Idempotency architecture.
//
// Three independent layers stop duplicate money movement:
//  1. Caller idempotency key  -> unique index on pay_operations(key, operation)
//  2. Request fingerprint     -> same key + different body = 409, never a charge
//  3. Provider request id     -> forwarded as the provider's own Idempotency-Key
//
// A provider call whose outcome is unknown (timeout, 5xx) is NEVER retried
// against a different provider. It is reconciled instead, because a request
// that reached the provider may already have collected money.

import { PaymentError } from "./types.ts";

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Stable JSON with sorted keys so semantically equal bodies hash equal. */
export function canonicalJson(value: unknown): string {
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === "object") {
      return Object.keys(v as Record<string, unknown>)
        .sort()
        .reduce<Record<string, unknown>>((acc, k) => {
          const inner = (v as Record<string, unknown>)[k];
          if (inner !== undefined) acc[k] = walk(inner);
          return acc;
        }, {});
    }
    return v;
  };
  return JSON.stringify(walk(value));
}

export const fingerprint = (operation: string, body: unknown): Promise<string> =>
  sha256Hex(`${operation}\n${canonicalJson(body)}`);

/**
 * Transaction fingerprint used by reconciliation to spot a duplicate charge
 * that slipped through with two different idempotency keys.
 */
export const transactionFingerprint = (parts: {
  provider: string;
  customerRef?: string | null;
  amountMinor: string;
  currency: string;
  /** Bucket timestamps so near-simultaneous retries collide on purpose. */
  atSeconds: number;
  windowSeconds?: number;
}): Promise<string> => {
  const w = parts.windowSeconds ?? 120;
  const bucket = Math.floor(parts.atSeconds / w);
  return sha256Hex([parts.provider, parts.customerRef ?? "-", parts.amountMinor, parts.currency, bucket].join("|"));
};

export type ClaimOutcome = "claimed" | "replayed" | "in_flight" | "conflict";

export interface ClaimedOperation {
  opId: string;
  outcome: ClaimOutcome;
  response: unknown | null;
  paymentId: string | null;
}

interface DbLike {
  rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
}

export async function claimOperation(
  db: DbLike,
  args: {
    idempotencyKey: string;
    operation: string;
    body: unknown;
    providerId?: string | null;
    orgId?: string | null;
    actorId?: string | null;
    lockSeconds?: number;
  },
): Promise<ClaimedOperation> {
  const fp = await fingerprint(args.operation, args.body);
  const { data, error } = await db.rpc("pay_claim_operation", {
    _key: args.idempotencyKey,
    _operation: args.operation,
    _fingerprint: fp,
    _provider: args.providerId ?? null,
    _org: args.orgId ?? null,
    _actor: args.actorId ?? null,
    _lock_seconds: args.lockSeconds ?? 60,
  });
  if (error) throw new PaymentError({ code: "idempotency_store_unavailable", message: error.message, status: 503, retryable: true });
  const row = (Array.isArray(data) ? data[0] : data) as
    { op_id: string; outcome: ClaimOutcome; response: unknown; payment_id: string | null } | undefined;
  if (!row) throw new PaymentError({ code: "idempotency_claim_failed", message: "No claim row returned", status: 500 });
  return { opId: row.op_id, outcome: row.outcome, response: row.response ?? null, paymentId: row.payment_id ?? null };
}

export async function completeOperation(
  db: DbLike,
  args: {
    opId: string;
    state: "completed" | "failed";
    response?: unknown;
    error?: unknown;
    paymentId?: string | null;
    providerRequestId?: string | null;
  },
): Promise<void> {
  await db.rpc("pay_complete_operation", {
    _op: args.opId,
    _state: args.state,
    _response: args.response ?? null,
    _error: args.error ?? null,
    _payment: args.paymentId ?? null,
    _provider_request_id: args.providerRequestId ?? null,
  });
}

/** Derive the key handed to the provider so their retry logic matches ours. */
export const providerIdempotencyKey = (opId: string, operation: string): string =>
  `doctools_${operation}_${opId}`.slice(0, 250);

export function rejectConflict(operation: string): never {
  throw new PaymentError({
    code: "idempotency_conflict",
    message: `The idempotency key for ${operation} was already used with a different request body.`,
    status: 409,
  });
}

export function rejectInFlight(operation: string): never {
  throw new PaymentError({
    code: "operation_in_flight",
    message: `${operation} with this idempotency key is still in flight. Poll the payment instead of retrying.`,
    status: 409,
    retryable: true,
  });
}
