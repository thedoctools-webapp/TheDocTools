# 8. Notifications

## 1. Purpose & scope
Deliver in-app, email, and (future) push notifications to users, with per-user preferences, batching, and realtime delivery.

## 2. Non-goals
- Marketing broadcasts (separate ESP campaigns).
- SMS (deferred).

## 3. Domain model
```
notifications(id, user_id, type, title, body, link, payload jsonb, read_at, created_at)
notification_preferences(user_id, type, in_app bool, email bool, push bool, digest_frequency)
email_templates(id, slug, subject, mjml, variables jsonb)
email_logs(id, user_id, template_slug, to, status, provider_message_id, error, ...)
```
Invariants:
- Each notification has a `type` string that maps to a template and preference row.
- User can mute a type; muted types skip both in-app and email.
- Idempotency: `(user_id, type, payload->>'dedupe_key')` unique when `dedupe_key` present.

## 4. Data model
As above. Indexes: `notifications(user_id, read_at NULLS FIRST, created_at desc)`, `notifications(user_id) WHERE read_at IS NULL` partial.

## 5. RLS & authorization
- `notifications`: SELECT/UPDATE (mark read) self; INSERT server only.
- `notification_preferences`: SELECT/UPDATE self.
- `email_logs`: SELECT admin; INSERT server.

## 6. API surface
- Client: `useNotifications()` returns list + unread count + `markRead(id)`.
- Realtime: subscribe to Supabase Realtime channel `notifications:{user_id}` filtered by `user_id=eq.<uid>`.
- Server helpers (edge fn): `notify(user_id, type, {title, body, link, payload, dedupe_key})` — writes row, optionally enqueues email.
- Triggers already in DB: `notify_new_follow`, `notify_new_blog_comment`, `notify_forum_post_upvote`, `notify_ai_run_finished`.

## 7. State & caching
React Query with realtime cache updates. Optimistic mark-read.

## 8. UX surfaces
- Nav bell dropdown with unread badge.
- `/notifications` full list.
- `/settings/notifications` — per-type matrix (in-app / email / push).

## 9. Background jobs
- `email_dispatcher` (every 30s): pulls queued emails, sends via Resend, records `email_logs`.
- `digest_builder` (hourly/daily/weekly per user preference): aggregates unread `type IN ('digestible')` into one email.
- `notification_retention`: hard-delete read notifications older than 90 days.

## 10. Observability
- `notify.created{type}`, `notify.email.sent/failed/bounced`, `notify.realtime.deliver_latency_ms`.
- Alert: bounce rate > 2%, dispatcher backlog > 1000.

## 11. Security & privacy
- Templates rendered server-side; user input HTML-escaped.
- Unsubscribe link is a signed JWT (`NOTIF_UNSUB_SECRET`) mapping to (user_id, type).
- Email SPF/DKIM/DMARC via `email_domain--setup_email_infra`.

## 12. Performance & scale targets
- Notify insert < 20 ms.
- Realtime deliver p95 < 500 ms.
- Email dispatcher 1000/min per worker.

## 13. Failure modes
| Failure | Mitigation |
|---|---|
| Resend outage | queue persists; retry with backoff up to 24h |
| Preference lookup miss | default to opt-in for transactional, opt-out for digest |
| Runaway trigger loop | dedupe_key + rate limit per (user_id, type) |

## 14. Testing
- Snapshot tests for MJML → HTML.
- Trigger tests: insert follow row, assert notification row.
- Load: 10k inserts/sec burst.

## 15. Rollout & migration
GA for in-app. Email digest behind flag `notifications.email.digest`. Push via Web Push API + APNs planned in Q3.

## 16. Cost model
Resend $0.0008/email. Realtime bundled with Supabase.

## 17. Open questions
- In-app "toast on realtime arrival" UX vs quiet badge only — user setting.
- Cross-device push — needs service worker (see PWA skill).
