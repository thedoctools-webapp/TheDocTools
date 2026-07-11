// Wave 3 | /v1/events route (events bounded context).
import { z } from "https://esm.sh/zod@3.23.8";
import {
  ServiceException,
  claimIdempotency,
  completeIdempotency,
  emitEvent,
} from "../service.ts";
import type { Caller } from "./caller.ts";

const EmitEventBody = z.object({
  event_name: z.string().min(1).max(120),
  aggregate_type: z.string().max(80).optional(),
  aggregate_id: z.string().max(160).optional(),
  payload: z.record(z.string(), z.unknown()).optional(),
});

export async function handleEmitEvent(req: Request, caller: Caller, correlationId: string) {
  if (!caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  const bodyJson = await req.json().catch(() => null);
  const parsed = EmitEventBody.safeParse(bodyJson);
  if (!parsed.success) {
    throw new ServiceException({
      code: "bad_request",
      message: "Invalid body",
      details: parsed.error.flatten().fieldErrors,
    });
  }
  const body = parsed.data;
  const idKey = req.headers.get("x-idempotency-key");
  const scope = `rest-v1:events:${caller.userId}`;

  if (idKey) {
    const claim = await claimIdempotency<{ event_id: string }>({
      key: idKey,
      scope,
      request: body,
      userId: caller.userId,
    });
    if (claim.replay) {
      return { replayed: true, ...(claim.response ?? {}), correlation_id: correlationId };
    }
    await emitEvent({
      eventName: body.event_name,
      aggregateType: body.aggregate_type,
      aggregateId: body.aggregate_id,
      payload: body.payload ?? {},
      actorId: caller.userId,
    });
    const response = { accepted: true, correlation_id: correlationId };
    await completeIdempotency({ key: idKey, scope, response });
    return response;
  }

  await emitEvent({
    eventName: body.event_name,
    aggregateType: body.aggregate_type,
    aggregateId: body.aggregate_id,
    payload: body.payload ?? {},
    actorId: caller.userId,
  });
  return { accepted: true, correlation_id: correlationId };
}
