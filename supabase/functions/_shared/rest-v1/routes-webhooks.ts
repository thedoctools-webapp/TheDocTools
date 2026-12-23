// Phase 6 | Admin webhook routes.
// POST /v1/webhooks/deliveries/:id/replay
//   Resets a webhook_deliveries row back to `pending` so the delivery pump
//   re-attempts it. Requires an admin (or super_admin) caller.
import { admin, ServiceException } from "../service.ts";
import { hasVerifiedAdminSession } from "../security-boundaries.ts";
import type { Caller } from "./caller.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireAdmin(userId: string, authorization: string | null): Promise<void> {
  const [{ data: isAdmin }, { data: isSuper }] = await Promise.all([
    admin.rpc("has_role", { _user_id: userId, _role: "admin" }),
    admin.rpc("has_role", { _user_id: userId, _role: "super_admin" }),
  ]);
  if (!hasVerifiedAdminSession(Boolean(isAdmin || isSuper), authorization)) {
    throw new ServiceException({ code: "forbidden", message: "Admin role and two-factor verification required" });
  }
}

export function matchReplayDeliveryPath(path: string): string | null {
  const m = path.match(/^\/v1\/webhooks\/deliveries\/([^/]+)\/replay$/);
  return m ? decodeURIComponent(m[1]) : null;
}

export async function handleReplayDelivery(
  deliveryId: string,
  caller: Caller,
  authorization: string | null,
): Promise<{ delivery_id: string; status: string; webhook_id: string; event: string }> {
  if (!caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  if (!UUID_RE.test(deliveryId)) {
    throw new ServiceException({ code: "bad_request", message: "delivery id must be a UUID" });
  }
  await requireAdmin(caller.userId, authorization);

  const { data, error } = await admin.rpc("replay_webhook_delivery", {
    _id: deliveryId,
    _actor: caller.userId,
  });
  if (error) {
    if (/not found or not replayable/.test(error.message)) {
      throw new ServiceException({ code: "not_found", message: "Delivery not found or not replayable" });
    }
    throw new ServiceException({ code: "internal", message: error.message });
  }
  const row = Array.isArray(data) ? data[0] : data;
  return {
    delivery_id: row?.id ?? deliveryId,
    status: row?.status ?? "pending",
    webhook_id: row?.webhook_id,
    event: row?.event,
  };
}
