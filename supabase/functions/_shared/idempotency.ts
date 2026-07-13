// Idempotency middleware for edge function POST/PATCH/DELETE handlers.
// Wraps claim + complete around a handler, keyed by the X-Idempotency-Key
// header. If the header is absent the handler runs once with no replay
// protection (opt-in for clients that want at-least-once retries).
//
// Usage:
//   return withIdempotency({
//     req, scope: "send-email", userId, body,
//     handler: async () => ({ status: 200, response: { ok: true } }),
//   });
//
// The handler's `response` is persisted; subsequent requests with the same
// key + hash return the stored response with the same status.
import {
  claimIdempotency,
  completeIdempotency,
  ServiceException,
} from "./service.ts";

export interface IdempotentHandlerResult {
  status: number;
  response: unknown;
}

export async function withIdempotency(params: {
  req: Request;
  scope: string;
  userId?: string | null;
  body: unknown;
  ttlSeconds?: number;
  handler: () => Promise<IdempotentHandlerResult>;
}): Promise<IdempotentHandlerResult & { replayed: boolean; key: string | null }> {
  const key = params.req.headers.get("x-idempotency-key");
  if (!key) {
    const r = await params.handler();
    return { ...r, replayed: false, key: null };
  }

  const claim = await claimIdempotency<IdempotentHandlerResult>({
    key,
    scope: params.scope,
    request: params.body,
    userId: params.userId ?? null,
    ttlSeconds: params.ttlSeconds,
  });
  if (claim.replay) {
    const stored = claim.response;
    if (stored && typeof stored === "object" && "status" in stored) {
      return { ...stored, replayed: true, key };
    }
    return { status: 200, response: stored, replayed: true, key };
  }

  try {
    const r = await params.handler();
    await completeIdempotency({
      key,
      scope: params.scope,
      response: r,
      status: r.status >= 500 ? "failed" : "completed",
    });
    return { ...r, replayed: false, key };
  } catch (err) {
    await completeIdempotency({
      key,
      scope: params.scope,
      response: { error: err instanceof ServiceException ? err.code : "internal" },
      status: "failed",
    });
    throw err;
  }
}
