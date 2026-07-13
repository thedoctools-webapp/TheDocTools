// Wave 1 | /v1/webhooks management routes (list/create/delete).
// Scoped to a workspace: caller must be an active member of the workspace
// (admin/owner role) to see or mutate its webhooks.
//
// Delivery replay lives in routes-webhooks.ts. This module is CRUD only.
import { z } from "https://esm.sh/zod@3.23.8";
import {
  admin,
  ServiceException,
  claimIdempotency,
  completeIdempotency,
} from "../service.ts";
import type { Caller } from "./caller.ts";
import { parsePagination, encodeCursor } from "./pagination.ts";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function requireWorkspaceRole(
  userId: string,
  workspaceId: string,
  roles: string[],
): Promise<void> {
  const { data } = await admin
    .from("workspace_members")
    .select("role, status")
    .eq("workspace_id", workspaceId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (!data) {
    // Don't disclose whether the workspace exists.
    throw new ServiceException({ code: "not_found", message: "Workspace not found" });
  }
  if (!roles.includes(data.role)) {
    throw new ServiceException({ code: "forbidden", message: `Requires role: ${roles.join(", ")}` });
  }
}

const ListQuery = z.object({
  workspace_id: z.string().uuid(),
});

export async function handleListWebhooks(url: URL, caller: Caller) {
  if (!caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  const parsed = ListQuery.safeParse(Object.fromEntries(url.searchParams));
  if (!parsed.success) {
    throw new ServiceException({
      code: "bad_request",
      message: "workspace_id query param required",
      details: parsed.error.flatten().fieldErrors,
    });
  }
  await requireWorkspaceRole(caller.userId, parsed.data.workspace_id, ["owner", "admin", "member"]);

  const { limit, cursor } = parsePagination(url, { limit: 25, max: 100 });
  let q = admin
    .from("webhooks")
    .select("id, workspace_id, url, description, events, is_active, created_at")
    .eq("workspace_id", parsed.data.workspace_id)
    .order("id", { ascending: true })
    .limit(limit + 1);
  if (cursor?.k === "id" && typeof cursor.v === "string") {
    q = q.gt("id", cursor.v);
  }
  const { data, error } = await q;
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  const rows = data ?? [];
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page.at(-1) as { id?: string } | undefined;
  const nextCursor = hasMore && last?.id ? encodeCursor({ k: "id", v: last.id }) : null;
  return { items: page, meta: { limit, next_cursor: nextCursor, has_more: hasMore } };
}

const CreateBody = z.object({
  workspace_id: z.string().uuid(),
  url: z.string().url().max(2048),
  description: z.string().max(500).optional(),
  events: z.array(z.string().min(1).max(120)).min(1).max(50),
  secret: z.string().min(16).max(512),
  is_active: z.boolean().default(true),
});

export async function handleCreateWebhook(req: Request, caller: Caller) {
  if (!caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  const bodyJson = await req.json().catch(() => null);
  const parsed = CreateBody.safeParse(bodyJson);
  if (!parsed.success) {
    throw new ServiceException({
      code: "bad_request",
      message: "Invalid body",
      details: parsed.error.flatten().fieldErrors,
    });
  }
  const body = parsed.data;
  await requireWorkspaceRole(caller.userId, body.workspace_id, ["owner", "admin"]);

  const idKey = req.headers.get("x-idempotency-key");
  const scope = `rest-v1:webhooks.create:${body.workspace_id}`;
  if (idKey) {
    const claim = await claimIdempotency<{ id: string }>({
      key: idKey,
      scope,
      request: body,
      userId: caller.userId,
    });
    if (claim.replay) return { replayed: true, ...(claim.response ?? {}) };
    const created = await insertWebhook(body);
    await completeIdempotency({ key: idKey, scope, response: created });
    return created;
  }
  return insertWebhook(body);
}

async function insertWebhook(body: z.infer<typeof CreateBody>) {
  const { data, error } = await admin
    .from("webhooks")
    .insert({
      workspace_id: body.workspace_id,
      url: body.url,
      description: body.description ?? null,
      events: body.events,
      secret: body.secret,
      is_active: body.is_active,
    })
    .select("id, workspace_id, url, description, events, is_active, created_at")
    .single();
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  return data;
}

export async function handleDeleteWebhook(id: string, caller: Caller) {
  if (!caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  if (!UUID_RE.test(id)) {
    throw new ServiceException({ code: "bad_request", message: "webhook id must be a UUID" });
  }
  // Look up the row to authorize by workspace.
  const { data: hook } = await admin
    .from("webhooks")
    .select("id, workspace_id")
    .eq("id", id)
    .maybeSingle();
  if (!hook) {
    throw new ServiceException({ code: "not_found", message: "Webhook not found" });
  }
  await requireWorkspaceRole(caller.userId, hook.workspace_id, ["owner", "admin"]);

  const { error } = await admin.from("webhooks").delete().eq("id", id);
  if (error) throw new ServiceException({ code: "internal", message: error.message });
  return { id, deleted: true };
}

export function matchWebhookPath(path: string): string | null {
  const m = path.match(/^\/v1\/webhooks\/([^/]+)$/);
  if (!m) return null;
  // Don't confuse with the delivery replay path (which has more segments).
  if (m[1].includes("/")) return null;
  return decodeURIComponent(m[1]);
}
