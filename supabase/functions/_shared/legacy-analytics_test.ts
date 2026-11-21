import { normalizeLegacyAnalyticsEvent } from "./legacy-analytics.ts";

Deno.test("legacy analytics accepts only page and experiment events", () => {
  const accepted = normalizeLegacyAnalyticsEvent({ event_name: "page_view" }, null);
  if (accepted?.event_name !== "page_view") throw new Error("page view should be accepted");
  if (normalizeLegacyAnalyticsEvent({ event_name: "admin.role_changed" }, null) !== null) {
    throw new Error("unregistered analytics events must be rejected");
  }
});

Deno.test("legacy analytics ignores client tenant and timestamp values", () => {
  const row = normalizeLegacyAnalyticsEvent({
    event_name: "page_view",
    tenant_id: "attacker-controlled",
    ts: "2000-01-01T00:00:00.000Z",
    path: "/tools?token=private#section",
    referrer: "https://example.test/page?email=private",
  }, "user-123", new Date("2026-11-21T00:00:00.000Z"));
  if (!row) throw new Error("valid page views should be accepted");
  if (row.tenant_id !== null) throw new Error("tenant attribution must be server-owned");
  if (row.ts !== "2026-11-21T00:00:00.000Z") throw new Error("event time must come from the server");
  if (row.path !== "/tools") throw new Error("query strings and fragments must be removed from paths");
  if (row.referrer !== "https://example.test/page") throw new Error("referrers must omit query strings");
  if (row.user_id !== "user-123") throw new Error("user attribution must come from verified auth");
});