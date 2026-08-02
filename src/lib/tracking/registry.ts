// Enterprise Event Tracking Platform | canonical event + property registry (client mirror).
// The server-side registry in `track_event_defs` is authoritative; this file keeps
// the TypeScript names in sync so callers cannot emit unregistered events.

export const EVENT_TYPES = [
  "product", "user", "business", "system", "security",
  "ai", "billing", "tool", "file", "api", "marketing",
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** Canonical event names. Namespaced `domain.action`, snake_case segments. */
export const TRACK_EVENTS = {
  // product
  page_viewed: "page.viewed",
  search_performed: "search.performed",
  search_result_clicked: "search.result_clicked",
  // user
  user_identified: "user.identified",
  user_signed_up: "user.signed_up",
  user_signed_in: "user.signed_in",
  // tool
  tool_opened: "tool.opened",
  tool_run_started: "tool.run_started",
  tool_run_succeeded: "tool.run_succeeded",
  tool_run_failed: "tool.run_failed",
  tool_output_downloaded: "tool.output_downloaded",
  // file
  file_uploaded: "file.uploaded",
  file_shared: "file.shared",
  // ai
  ai_run_started: "ai.run_started",
  ai_run_completed: "ai.run_completed",
  // billing
  checkout_started: "billing.checkout_started",
  subscription_created: "billing.subscription_created",
  // api
  api_request_made: "api.request_made",
  // marketing
  cta_clicked: "marketing.cta_clicked",
  newsletter_subscribed: "marketing.newsletter_subscribed",
  // experimentation
  experiment_exposure: "experiment.exposure",
  goal_converted: "goal.converted",
} as const;

export type TrackEventName = (typeof TRACK_EVENTS)[keyof typeof TRACK_EVENTS];

/** Property registry mirror: name -> type. Keep aligned with `track_property_defs`. */
export const TRACK_PROPERTIES: Record<string, "string" | "number" | "integer" | "boolean" | "object" | "array"> = {
  path: "string",
  referrer: "string",
  tool_slug: "string",
  duration_ms: "integer",
  outcome: "string",
  error_code: "string",
  file_count: "integer",
  file_bytes: "integer",
  query: "string",
  result_count: "integer",
  plan_key: "string",
  amount: "number",
  currency: "string",
  experiment_key: "string",
  variant: "string",
  utm: "object",
  model: "string",
  tokens: "integer",
};
