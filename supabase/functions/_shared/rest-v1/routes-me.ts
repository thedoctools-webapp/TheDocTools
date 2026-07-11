// Wave 3 | /v1/me route handler (identity bounded context).
import { admin, ServiceException } from "../service.ts";
import type { Caller } from "./caller.ts";

export async function handleMe(caller: Caller) {
  if (caller.kind === "anon" || !caller.userId) {
    throw new ServiceException({ code: "unauthorized", message: "Authentication required" });
  }
  const { data: profile } = await admin
    .from("profiles")
    .select("id, email, full_name, avatar_url")
    .eq("id", caller.userId)
    .maybeSingle();
  return {
    caller_kind: caller.kind,
    api_key_id: caller.apiKeyId ?? null,
    scopes: caller.scopes ?? [],
    profile,
  };
}
