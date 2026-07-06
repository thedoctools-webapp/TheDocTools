# Notification System Architecture

Owner: Principal Notification Systems Architecture
Audience: Senior backend, platform, SRE, DevEx, and security engineers
Horizon: 2026 → 2030
Stack of record: React 18 + Vite 5 + TypeScript 5 + Tailwind v3 (frontend) | Lovable Cloud (Supabase Postgres 15, PostgREST, GoTrue, Storage, Edge Functions on Deno, Realtime, pgmq, pg_cron) | ESP/SMS/Push providers (Resend, SES, SendGrid, Twilio, FCM, APNs, Web Push) | Redis + Kafka (future)

Related modules: `08-notifications.md`, `00bf-email-template-management.md`, `00bd-branding.md`, `00be-localization-i18n.md`, `13-integrations-webhooks.md`, `11-audit.md`, `16-multitenant.md`.

---

## 1. Notification System Overview

### 1.1 Purpose
Deliver every user-visible message the platform produces — transactional, system, security, digest, marketing — through the right channel, in the right language, honoring the recipient's preferences and the tenant's policies, with auditable proof of delivery.

### 1.2 Business goals
- One place for every message the platform sends; no more per-feature ad-hoc email/SMS code.
- Respect user consent and quiet hours by default (regulatory + trust).
- Guarantee delivery of critical notifications (security, billing) with SLO-level reliability.
- Enable product teams to ship a new notification type in hours, not sprints.

### 1.3 Technical goals
- p95 in-app deliver < 500 ms; email queue-to-send p95 < 30 s; SMS p95 < 10 s.
- 99.99% availability of the ingest API; at-least-once delivery with idempotent consumers.
- Multi-channel, multi-provider, multi-tenant, multi-locale, multi-brand by construction.
- Zero-downtime provider failover; no message loss on ESP outage.

### 1.4 Responsibilities
Owns: notification ingest, preference resolution, channel routing, queueing, scheduling, retries, provider adapters, delivery tracking, digests, in-app inbox, unsubscribe surfaces, notification-scoped audit.
Does NOT own: template authoring/rendering (Email Templates + future SMS/push template modules), event source-of-truth (producers own their domain events), contact/segment data (CRM/marketing later), transport credentials rotation (Secrets), webhook signing keys (Webhooks module).

### 1.5 Module boundaries
```
Producers (Auth, Billing, Blog, AI, Follows, ...)
        │  domain events
        ▼
┌───────────────────┐    ┌──────────────┐   ┌────────────────┐
│ Notification API  │──► │ Rules Engine │──►│ Preference     │
│  ingest + inbox   │    │ (route+dedupe│   │ Resolver       │
└───────────────────┘    └──────┬───────┘   └───────┬────────┘
                                ▼                    ▼
                        ┌──────────────────────────────────┐
                        │ Scheduler + Queue (per channel)  │
                        └───────┬─────────────┬────────────┘
                                ▼             ▼
                        ┌────────────┐  ┌────────────┐
                        │ Renderer   │  │ Channel    │
                        │ (Templates)│  │ Workers    │
                        └────────────┘  └─────┬──────┘
                                              ▼
                                    Providers (Resend/SES/Twilio/FCM/APNs/Web Push/Webhooks)
```

### 1.6 Integration strategy
Producers call one contract: `notify({ tenant_id, type, recipient, payload, dedupe_key?, priority?, scheduled_at? })`. Everything downstream — preference lookup, channel selection, rendering, provider choice, retries — is opaque to the producer. Consumers (in-app, email, SMS, push, webhook) subscribe to a single canonical `NotificationDispatched` event stream.

---

## 2. Notification Domain Model

Aggregate root: **Notification** (one logical message to one recipient; may fan out to multiple channel deliveries).

| Entity | Responsibility |
|---|---|
| Notification | Canonical record: tenant, type, recipient, payload, dedupe key, priority, status. |
| NotificationEvent | Inbound domain event from producers; normalized to a Notification via rules. |
| NotificationType | Registry entry: category, default channels, mandatory (cannot opt out), template slugs per channel, retention. |
| NotificationTemplate | Reference to a channel-specific template (email → Email Templates module; SMS/push → their template modules). |
| NotificationChannel | `in_app | email | sms | web_push | mobile_push | webhook | slack | teams | whatsapp`. |
| DeliveryProvider | Adapter for a concrete vendor (Resend, SES, Twilio, FCM, APNs, Web Push, Slack, Sinch). |
| Recipient | Resolved target: `user_id` (primary) or ad-hoc `address` (`email:x@y`, `phone:+1…`, `webhook:https://…`). |
| RecipientGroup | Named audience (team, role, tenant-wide) resolved at send time. |
| PreferenceProfile | Per-user matrix `(type × channel) → {allowed, digest_frequency}` + timezone, locale, quiet hours. |
| DeliveryAttempt | One provider call: attempt #, provider, request, response, latency, error, status. |
| DeliveryStatus | Terminal or transient state per channel delivery (`queued`, `sending`, `sent`, `delivered`, `bounced`, `failed`, `suppressed`). |
| NotificationQueue | Per-channel + per-tenant queue with priority lanes. |
| NotificationSchedule | Future-dated or recurring send definition. |
| NotificationCampaign | Multi-recipient orchestrated send (digest, announcement); groups Notifications under one parent. |
| NotificationRule | Author-defined mapping `event → notification_type + channel overrides + throttle + dedupe`. |
| NotificationLog | Append-only per-event history for observability. |
| AuditRecord | Hash-chained governance log (opt-in changes, admin sends, suppressions). |

Invariants:
- Every Notification has a `type` present in the registry; unknown types are rejected.
- Mandatory types (security, billing) bypass user opt-out but honor quiet hours only when non-critical.
- `(tenant_id, recipient_id, type, dedupe_key)` unique when `dedupe_key` present.
- Delivery is at-least-once; consumers dedupe on `notification_id + channel`.

---

## 3. Supported Notification Channels

| Channel | Transport | Primary provider(s) | Latency SLO | Notes |
|---|---|---|---|---|
| In-app | Postgres + Supabase Realtime | Native | p95 < 500 ms | Always on; persisted inbox. |
| Email | HTTPS to ESP | Resend (primary), SES/SendGrid/Mailgun (failover) | queue→send p95 < 30 s | Rendered by Email Templates module. |
| SMS | HTTPS to Twilio | Twilio (primary), Sinch (failover) | p95 < 10 s | E.164 phone required; suppression on STOP. |
| Web Push | VAPID → browser push service | Native Web Push (FCM/Mozilla/Apple push endpoints) | p95 < 5 s | Requires per-device subscription record. |
| Mobile Push | FCM / APNs | FCM (Android), APNs (iOS) | p95 < 5 s | Device tokens managed per install. |
| Browser (in-tab toasts) | Realtime → client toast | Native | p95 < 500 ms | UX overlay of in-app channel. |
| Webhook | HTTPS POST to tenant URL | Webhooks module | p95 < 10 s | Signed (HMAC), retried with backoff. |
| Slack (future) | Slack Web API / Incoming Webhook | Connector | p95 < 5 s | Per-workspace OAuth. |
| Microsoft Teams (future) | Graph API / Incoming Webhook | Connector | p95 < 5 s | Per-tenant OAuth. |
| WhatsApp (future) | Twilio WhatsApp / Sinch | Connector | p95 < 15 s | Templated (WABA). |
| Future AI channels | Voice (TTS+telephony), rich cards, wearables | Adapter TBD | — | Same channel adapter interface. |

Channel adapters share one interface: `send(RenderedMessage, RecipientAddress) → DeliveryResult`. Adding a channel is a new adapter plus registry entry, not a fork of the pipeline.

---

## 4. Notification Lifecycle

```
producer.emit(event)
   ├─► ingest API validates + persists NotificationEvent
   ├─► Rules engine matches event → NotificationType (+ dedupe/throttle)
   ├─► Recipient resolver (user, group, expression) yields recipient set
   ├─► Preference resolver reduces channels per recipient
   ├─► Localization + Branding resolved per (recipient, tenant, brand)
   ├─► Personalization engine binds variables + context
   ├─► Scheduler places into per-channel queues (immediate or scheduled_at)
   ├─► Channel workers dequeue, render (via Templates), call provider
   ├─► Provider response → DeliveryAttempt; success or retry (backoff+jitter)
   ├─► Tracking events (delivered, opened, clicked, bounced) update status
   └─► Retention job archives + hard-deletes per policy
```

Stage details:
- **Trigger** — any producer calls `notify()` or emits a domain event on the bus.
- **Rule evaluation** — deterministic; rules are versioned; conflicts resolved by specificity then priority.
- **Template selection** — by `(type, channel, locale, brand)` with fallback chain.
- **Localization** — recipient locale > tenant default > `en-US`.
- **Brand injection** — via Branding token resolver at render time.
- **Personalization** — schema-validated variables; unknown variables rejected pre-queue.
- **Scheduling** — `scheduled_at` future, or digest window; quiet-hours defers non-critical messages.
- **Queueing** — pgmq queues today (`nq_<channel>`), Kafka topics future; per-tenant fairness via consistent hashing.
- **Delivery** — worker calls provider; result recorded.
- **Retry** — transient failures re-enqueued with exponential backoff + jitter; hard failures go to DLQ.
- **Tracking** — provider webhooks update DeliveryStatus; opens/clicks recorded when applicable.
- **Archiving** — read in-app notifications purged after 90 days; delivery logs partitioned monthly; audit retained 7 years.

---

## 5. Delivery Engine

- **Asynchronous** — ingest returns 202 with `notification_id`; delivery happens in workers.
- **Priority queues** — three lanes per channel: `critical` (security/billing), `standard`, `bulk` (digest/marketing). Weighted fair dequeue (e.g., 60/30/10).
- **Retry logic** — attempt count per delivery; classified errors:
  - `retryable_transient` (5xx, timeout, 429): retry with backoff.
  - `retryable_provider` (provider outage): failover to secondary provider.
  - `permanent` (invalid address, hard bounce, opt-out): mark failed, add to suppression.
- **Exponential backoff** — `base * 2^attempt ± jitter`, capped; e.g., email 30 s → 1 m → 5 m → 30 m → 2 h, max 6 attempts within 24 h.
- **Dead letter queue** — after max attempts, moved to `nq_<channel>_dlq` with full context for manual replay.
- **Rate limiting** — token bucket per (tenant, channel, provider); global provider caps (Twilio TPS) enforced at worker layer.
- **Batch delivery** — providers that support batch (SES `SendBulkEmail`, FCM multicast, web push batch) grouped by identical template hash.
- **Provider failover** — health monitor tracks success ratio per provider; automatic failover when 5-min success < 95% or circuit open; sticky routing to preserve `Message-ID` continuity where required.
- **Idempotency** — client `Idempotency-Key` on ingest; server dedupe key on notification; provider `client_reference_id` per attempt to survive worker retries.
- **Duplicate prevention** — `(recipient_id, type, dedupe_key)` unique index; sliding-window throttle per type.

---

## 6. Personalization Engine

- **Dynamic variables** — declared in the notification type's payload schema; validated at ingest.
- **Merge fields** — resolved at render time by the channel's template engine (Email Templates renderer for email, analogous for SMS/push).
- **Localization** — locale bundles overlay type-scoped strings; recipient locale precedence.
- **Brand themes** — Branding module resolves `(tenant_id, brand_id)` → tokens injected into template.
- **Conditional content** — safe AST (`if/unless/switch`) inside templates; expressions bound to variable schema.
- **Recipient preferences** — preferred greeting, pronouns, and format (long/short) resolved from profile.
- **Organization branding** — tenant sender name, footer, reply-to, unsubscribe center URL.
- **Context-aware** — signals such as device (`web|ios|android`), platform locale, last active time can gate content variants.

---

## 7. User Preferences

Data shape: `notification_preferences (user_id, tenant_id, type, channel, allowed bool, digest_frequency, updated_at)` plus `notification_profiles (user_id, tenant_id, timezone, locale, quiet_hours tstzrange[], vacation_until)`.

Rules:
- **Opt-in / opt-out** — per `(type, channel)`; defaults derived from category (transactional opt-in default, marketing opt-out default).
- **Mandatory categories** — security, billing, legal cannot be muted (except channel switch, e.g., email→in-app).
- **Channel preferences** — user can prefer SMS over email for a type; router respects.
- **Quiet hours** — non-critical messages deferred to next allowed window; critical still delivered.
- **Digest mode** — user chooses `off | hourly | daily | weekly` per type; digest builder aggregates.
- **Language preference** — used by renderer to pick locale bundle.
- **Time zone** — used by scheduler and digest builder.
- **Organization policies** — tenants may enforce minimums (e.g., cannot mute `security.alert`); user preferences intersect tenant policy; tenant policy wins on conflicts for enforced types.
- **Unsubscribe** — one-click list-unsubscribe (RFC 8058) header on every marketing email; token maps to `(user_id, tenant_id, type)`.

---

## 8. Relationships

| Module | Direction | Contract |
|---|---|---|
| Users | Notifications ← Users | Reads identity, timezone, locale, verified addresses. |
| Organizations / Tenants | Notifications ← Tenants | Enforces tenant scope and policies. |
| Teams | Notifications ← Teams | Resolves group recipients. |
| Branding | Notifications ← Branding | Reads brand tokens for render. |
| Localization | Notifications ← i18n | Reads locale bundles + fallback chain. |
| Email Templates | Notifications → Templates | Calls `render()` for email channel. |
| Billing / Payments | Billing → Notifications | Emits invoice/dunning events. |
| Analytics | Notifications → Analytics | Emits delivery + engagement events. |
| API Platform | External → Notifications | `POST /notifications` scoped by API key. |
| Webhooks | Notifications → Webhooks | Webhook channel delegates to Webhooks module for signing + retry policy. |
| Administration | Admin → Notifications | Cross-tenant operations (replay DLQ, suppress, resend). |
| Dashboard | Dashboard → Notifications | Consumes metrics and inbox counts. |
| Future AI Platform | AI → Notifications | Suggests optimal channel/send time; never sends autonomously without policy. |

---

## 9. REST API Architecture

Base `/api/v1/notifications`. All mutations require `Idempotency-Key`.

| Verb | Path | Purpose | Auth |
|---|---|---|---|
| POST | `/notifications` | Create + dispatch (or schedule) a notification | `notifications.write` or API key |
| POST | `/notifications/batch` | Bulk ingest (up to 1000) | `notifications.write` |
| POST | `/notifications/:id/schedule` | Change/attach schedule | `notifications.write` |
| POST | `/notifications/:id/cancel` | Cancel if not yet sent | `notifications.write` |
| GET | `/notifications` | Recipient inbox (paginated, cursor) | user session |
| GET | `/notifications/:id` | Detail with delivery attempts | owner or `notifications.admin` |
| POST | `/notifications/:id/read` | Mark read | owner |
| GET | `/notifications/:id/deliveries` | Delivery attempts + statuses | owner or admin |
| POST | `/notifications/:id/retry` | Force retry (admin) | `notifications.admin` |
| GET | `/preferences` | Effective preferences for user | user session |
| PATCH | `/preferences` | Update preferences | user session |
| GET | `/preferences/unsubscribe?token=…` | One-click unsubscribe | signed token |
| GET | `/analytics/notifications` | Aggregates by type/channel/status | `notifications.read.analytics` |
| POST | `/templates/preview` | Render preview across channels | `notifications.write` |
| GET | `/campaigns/:id` | Campaign detail + progress | `notifications.admin` |
| POST | `/campaigns` | Create campaign | `notifications.admin` |
| POST | `/campaigns/:id/cancel` | Cancel campaign | `notifications.admin` |

Internal service endpoints (service role): `POST /internal/events` (rules ingest), `POST /internal/deliveries/callback` (provider webhooks).

---

## 10. Database Design

All in `public`, tenant-scoped, RLS-on, with GRANTs colocated in migrations.

```sql
notification_types(
  slug PK, category text, mandatory bool,
  default_channels text[], template_slugs jsonb,
  default_priority text, retention_days int
)

notifications(
  id uuid PK, tenant_id uuid NOT NULL, type text REFERENCES notification_types,
  recipient_user_id uuid, recipient_address jsonb, -- {email|phone|webhook}
  payload jsonb NOT NULL,
  dedupe_key text, priority text CHECK (priority IN ('critical','standard','bulk')),
  status text CHECK (status IN ('pending','scheduled','queued','sent','delivered','failed','cancelled','suppressed')),
  scheduled_at timestamptz, created_at timestamptz, sent_at timestamptz,
  campaign_id uuid, source_event_id uuid,
  UNIQUE (tenant_id, recipient_user_id, type, dedupe_key)
) PARTITION BY RANGE (created_at); -- monthly

notification_deliveries(
  id bigserial PK, notification_id uuid REFERENCES notifications,
  channel text, provider text, attempt int,
  status text, provider_message_id text,
  request_id text, response jsonb, error_code text, error_detail text,
  scheduled_at timestamptz, sent_at timestamptz, delivered_at timestamptz,
  latency_ms int
) PARTITION BY RANGE (sent_at);

notification_preferences(
  user_id uuid, tenant_id uuid, type text, channel text,
  allowed bool, digest_frequency text,
  updated_at timestamptz,
  PRIMARY KEY (user_id, tenant_id, type, channel)
)

notification_profiles(
  user_id uuid, tenant_id uuid, timezone text, locale text,
  quiet_hours jsonb, vacation_until timestamptz,
  PRIMARY KEY (user_id, tenant_id)
)

notification_rules(
  id uuid PK, tenant_id uuid, name text,
  event_selector jsonb, -- match spec
  notification_type text, channel_overrides jsonb,
  throttle jsonb, dedupe_key_template text,
  priority int, version int, enabled bool
)

notification_campaigns(
  id uuid PK, tenant_id uuid, name text, type text,
  audience jsonb, template_refs jsonb,
  scheduled_at timestamptz, status text,
  created_by uuid, created_at timestamptz
)

notification_suppressions(
  id uuid PK, tenant_id uuid, address_type text, address text,
  reason text, source text, created_at timestamptz,
  UNIQUE (tenant_id, address_type, address)
)

notification_devices(
  id uuid PK, user_id uuid, tenant_id uuid, platform text,
  token text, endpoint text, keys jsonb, last_seen_at timestamptz,
  UNIQUE (user_id, platform, token)
)

notification_events_inbox(
  id uuid PK, tenant_id uuid, source text, event_type text,
  payload jsonb, dedupe_key text, received_at timestamptz,
  processed_at timestamptz, status text
)

notification_audit(
  id bigserial PK, tenant_id uuid, actor_id uuid, action text,
  entity_type text, entity_id text, before jsonb, after jsonb,
  prev_hash text, hash text, created_at timestamptz
)
```

Indexes: `notifications (tenant_id, recipient_user_id, status, created_at DESC)`, `(tenant_id, type, created_at DESC)`, partial `(recipient_user_id) WHERE status IN ('sent','delivered') AND read_at IS NULL`; `notification_deliveries (notification_id)`, `(provider, sent_at DESC)`; BRIN on `sent_at`.

RLS:
- Recipient can select/update-read own notifications.
- Producers/service roles insert via SECURITY DEFINER RPC (`enqueue_notification`).
- Preferences: self read/write; admin read.
- Deliveries + audit: admin read, service insert.
- Devices: self manage.

---

## 11. Folder Structure

```
supabase/functions/
  notifications-api/                # REST facade
  process-notification-queue/       # channel workers (pgmq consumer)
  process-notification-schedule/    # cron: promote scheduled → queued
  process-notification-digest/      # cron: build digests
  process-provider-callbacks/       # provider webhook receiver
  _shared/
    notifications/
      controllers/                  # HTTP → services
      services/                     # ingest, dispatch, cancel, digest, campaign
      repositories/                 # Supabase data access
      entities/                     # Notification, Delivery, Preference, ...
      dto/                          # request/response (Zod)
      validators/                   # payload schemas, address validation, throttle rules
      middleware/                   # auth, tenant, rbac, idempotency, rate limit
      channels/                     # adapters
        in-app/
        email/
        sms/
        web-push/
        mobile-push/
        webhook/
        slack/          # future
        teams/          # future
        whatsapp/       # future
      delivery/                     # provider clients, failover, circuit breaker
      templates/                    # channel template resolvers (delegates to Email Templates for email)
      preferences/                  # preference + quiet-hours + policy resolver
      queue/                        # pgmq wrappers, priority dequeue, DLQ ops
      scheduler/                    # schedule + digest windowing
      events/                       # domain events + CloudEvents publisher
      rules/                        # rule engine + registry
      campaigns/                    # campaign orchestration
      routes/                       # route registration
      config/                       # limits, provider config, feature flags
      tests/                        # unit + integration harnesses
    shared/                         # cross-module utils
```

Directory intents:
- `channels/` — one folder per channel, each implementing the same adapter interface.
- `delivery/` — provider client + circuit breaker + failover selection (channel-agnostic).
- `queue/` — the only place that talks to pgmq/Kafka; the rest of the code stays transport-free.
- `rules/` — declarative mapping from events to notification types; hot-reloadable.
- `preferences/` — sole owner of consent + quiet-hours + policy math.

Frontend `src/modules/notifications/` mirrors: `pages/` (inbox, preferences center), `components/` (bell, toast, digest), `hooks/` (`useInbox`, `usePreferences`), `api/`.

---

## 12. Validation Rules

- **Recipients** — `user_id` must exist in tenant, or `address` must pass channel-specific format (email RFC 5322, phone E.164, webhook HTTPS + allow-listed domain if strict mode).
- **Templates** — referenced slug must exist and be `published` for the resolved `(channel, locale, brand)`; otherwise fallback chain; else reject at ingest.
- **Variables** — payload validated against the notification type's JSON Schema; unknown fields rejected in strict mode.
- **Schedules** — `scheduled_at` in future, ≤ 90 days out; recurring rules validated against cron grammar with max frequency guard.
- **Channels** — must be in the type's allowed set; SMS requires verified phone; push requires an active device record.
- **Preferences** — cannot disable a mandatory type; digest frequency in enum.
- **Campaign rules** — audience size ≤ tenant plan cap; throttle rate ≤ provider TPS.
- **Attachments** — size ≤ 20 MB total; MIME whitelist; virus scan hook (future) before send.

---

## 13. Security

- **RBAC**: `notifications.{read,write,admin,send_broadcast,manage_rules,read.analytics}`.
- **Recipient privacy** — PII (email, phone) never logged in plaintext; only hashed reference in logs; full detail in encrypted delivery row accessible to admins.
- **Sensitive content** — types marked `sensitive` skip preview systems, redact bodies in logs, disallow forwarding.
- **Rate limiting** — token bucket per API key + per tenant + per user; abuse detection alerts on anomalous volume.
- **Organization isolation** — `tenant_id` RLS on every table; workers assert `notification.tenant_id == worker.tenant_context`.
- **Audit logging** — every preference change, admin send, DLQ replay, suppression hash-chained.
- **Secure delivery** — TLS to all providers, mTLS to internal services, HMAC-signed webhooks (per Webhooks module).
- **Suppression list** — hard bounces, spam complaints, unsubscribes recorded; renderer/dispatcher consult before send.
- **Unsubscribe tokens** — HMAC-signed with `NOTIF_UNSUB_SIGNING_KEY`, expire on preference update.
- **OWASP alignment** — A01 access via RLS; A03 injection via schema validation; A04 insecure design mitigated by adapter isolation; A08 integrity via audit chain; A09 logging via structured event stream.
- **Compliance** — GDPR (right to erasure purges notifications + PII), CAN-SPAM (List-Unsubscribe + physical address in marketing footer), TCPA (SMS opt-in proof captured), CCPA.

---

## 14. Performance

- **Queue processing** — pgmq per channel with priority lanes; Kafka partitions per `tenant_id` (future) for isolation.
- **Redis** — hot caches for preference profiles, suppression lookups, provider circuit state (TTL 60 s), rate-limit buckets.
- **Caching** — notification-type registry, rules, and template resolutions cached in-process with pub/sub invalidation on publish.
- **Batch processing** — coalesce identical renders; batch provider APIs where supported (SES 50/req, FCM 500/multicast).
- **Provider pooling** — persistent HTTPS connections, keep-alive, per-provider concurrency caps.
- **Database indexing** — see §10; hot inbox query served by partial index on unread.
- **Horizontal scaling** — workers stateless; scale by channel; per-tenant fairness via consistent hashing.
- **Distributed workers** — worker pools per region; queues local to region for latency; global suppression list replicated.
- **Backpressure** — API returns 429 when tenant burst quota exceeded; producers instructed to retry with backoff.

Targets: ingest 10k rps sustained per region; in-app deliver p95 < 500 ms; email dispatch p95 < 30 s; SMS p95 < 10 s; cache hit ≥ 95% for preferences.

---

## 15. Monitoring

Metrics:
- `notif_ingest_total{type,tenant,status}`
- `notif_dispatched_total{channel,provider,status}`
- `notif_delivery_latency_ms{channel,provider}` (histogram)
- `notif_delivery_success_ratio{channel,provider}` (rolling 5 min)
- `notif_retry_total{channel,reason}` / `notif_dlq_depth{channel}`
- `notif_queue_depth{channel,priority}` / `notif_queue_age_seconds{channel,priority}`
- `notif_provider_up{provider}` (from circuit breaker)
- `notif_template_render_ms{channel,template}`
- `notif_preferences_lookup_ms` / `notif_suppression_hits_total`

Alerts:
- Delivery success < 98% for any critical type over 5 min → page.
- Queue age p95 > SLO for 10 min → page.
- DLQ depth > threshold → ticket.
- Provider circuit open > 5 min → page + failover check.
- Unsub rate spike (>3× baseline) → notify comms owners.

Dashboards per tenant + per channel; SLOs published: 99.9% delivery for critical, 99.5% for standard, best-effort for bulk.

---

## 16. Logging & Auditing

- **Notification logs** — one structured record per notification (ingest + status transitions).
- **Delivery logs** — one row per attempt (`notification_deliveries`), sampled to logging sink at 100% failures, 10% successes.
- **Retry logs** — reason, attempt, next_run_at, provider — searchable for on-call.
- **Preference logs** — every mutation with actor, before/after, source (`user_ui|api|admin`).
- **Security logs** — auth failures, RBAC denials, suppression bypass attempts.
- **Campaign logs** — audience size, sent/failed counts, cancellation reasons.
- **Audit logs** — hash-chained per tenant.
- **Compliance logs** — unsubscribe events, consent proofs, erasure operations.

Retention: notifications and delivery logs 90 days hot + 2 years cold; audit 7 years; suppression list indefinite; security logs 1 year.

---

## 17. Event-Driven Architecture

CloudEvents 1.0 on the platform bus (pgmq/`LISTEN NOTIFY` now, NATS/Kafka future). All consumers idempotent via CloudEvent `id`.

| Event | Producer | Consumers |
|---|---|---|
| `notification.created` | Ingest | Analytics, Audit, Rules debug |
| `notification.scheduled` | Scheduler | Analytics |
| `notification.queued` | Dispatcher | Tracing |
| `notification.sent` | Channel worker | Analytics, Realtime (in-app) |
| `notification.delivered` | Provider callback | Analytics, Realtime |
| `notification.failed` | Channel worker | Analytics, Ops alerting, Suppression updater |
| `notification.retry_triggered` | Retry policy | Ops dashboards |
| `notification.opened` / `notification.clicked` | Provider callback / pixel | Analytics, AI optimizer |
| `notification.preference_updated` | Preferences service | Rules, Consent audit, Cache invalidator |
| `notification.campaign_completed` | Campaign orchestrator | Analytics, Admin UI |
| `notification.suppressed` | Suppression manager | Audit, Compliance |

Consumers subscribe by topic and are horizontally scalable. Ordering guaranteed only within `(tenant_id, notification_id)`.

---

## 18. Integration Strategy

- **Users** — canonical addresses, verified state, locale/timezone; preference profile FK.
- **Organizations / Teams** — audience resolution and tenant policy enforcement.
- **Branding / Localization / Email Templates** — supply render inputs; notification module never bundles copy.
- **Billing / Payments** — emit invoice, payment failed, dunning, plan-change events → mapped to notification types.
- **Analytics** — consumes the full event stream; owns funnels and engagement dashboards.
- **API Platform** — external systems create notifications via API key with per-key quotas.
- **Webhooks** — the `webhook` channel delegates dispatch, signing, and retries to the Webhooks module.
- **Dashboard** — surfaces inbox, unread counts, per-user preference center.
- **Administration** — cross-tenant governance, DLQ replay, forced suppression, compliance exports.
- **Future AI Platform** — subscribes to engagement events; suggests channel and send-time; writes proposals to `notification_rules` in `draft` for human approval.

---

## 19. Testing Strategy

- **Unit** — rule matcher, preference resolver, quiet-hours math, backoff calculator, adapter contract mocks.
- **Integration** — event → notification → queue → provider (in-memory adapter) → status assertions; RLS matrix per role.
- **Delivery** — sandbox providers (Resend/Twilio sandbox, FCM test tokens); assert provider payload shape and headers.
- **Template** — golden-file snapshots per `(type, channel, locale, brand)`; regressions block CI.
- **Queue** — fault injection: worker crash mid-attempt asserts at-least-once with dedupe.
- **Performance** — k6 ingest at 10k rps; steady-state dispatch benchmark per channel.
- **Security** — RLS negative tests, unsubscribe token forgery, PII leakage scans on logs, rate-limit bypass attempts.
- **Regression** — replay last N production events against new build; diff must be empty or explicitly approved.
- **Chaos** — provider outage simulation, region failover, pgmq lag injection; SLOs must hold or degrade gracefully.

---

## 20. Scalability

- **Billions of notifications** — partitioned tables (monthly), TTL archival, cold storage for aged rows.
- **Millions of users** — preference profile lookup O(1) via composite PK + cache.
- **Enterprise customers** — optional dedicated worker pool, isolated pgmq queues, per-tenant provider credentials.
- **Multi-tenant** — RLS + tenant scope on every row; global suppression separate from tenant suppression.
- **Global regions** — regional queues + workers; provider selection by recipient region; global control plane.
- **Horizontal scaling** — API, workers, callback receivers scale independently; no sticky state.
- **Distributed queues** — pgmq per channel now; Kafka partitions per tenant when volume warrants.
- **Microservices migration** — clean-arch boundaries let ingest, rules, dispatcher, and callback services split into separate deploys with gRPC contracts.

---

## 21. Common Anti-Patterns

| Anti-pattern | Failure mode | Correct approach |
|---|---|---|
| Synchronous delivery in request path | Request latency tied to provider; outage cascades | Ingest → queue → workers |
| No retry strategy / retry forever | Silent losses or infinite loops | Classified retries with cap + DLQ |
| Ignoring user preferences | Complaints, spam labels, legal risk | Preference resolver as mandatory gate |
| Hardcoded templates in producer code | Content drift, no localization | Templates in Templates module |
| No localization | Poor UX + compliance risk in EU/APAC | Locale bundles + fallback |
| Weak queue design (single global queue) | Head-of-line blocking, noisy neighbors | Per-channel + per-priority + per-tenant partitioning |
| No provider failover | Vendor outage = platform outage | Multi-provider with circuit breaker |
| Poor analytics | Blind to engagement + regressions | End-to-end event stream + dashboards |
| Same channel for everything | Alert fatigue | Rules + user channel preferences |
| Logging PII in plaintext | Privacy breach | Hashed refs + encrypted payload rows |

---

## 22. Enterprise Best Practices

- **Messaging architecture** — separate ingest, decide, render, deliver, observe; one contract per boundary.
- **Event-driven design** — every state change is an event; consumers idempotent and decoupled.
- **Notification design** — one type per user-perceivable event; short bodies; single primary CTA.
- **Performance** — asynchronous by default; batch where providers allow; cache aggressively at read.
- **Security** — least privilege on RBAC and provider tokens; PII minimization in logs; signed unsubscribe/preview URLs.
- **Scalability** — partition queues and tables; per-tenant fairness; regional deploys.
- **Maintainability** — adapters, rules, and templates are the extension points; core pipeline stable.
- **DevEx** — CLI to emit test events, render previews across channels, replay DLQ locally; typed client from OpenAPI.
- **Operational excellence** — SLOs per category, weekly review of DLQ and top errors, quarterly failover drills.

---

## 23. Implementation Roadmap

### Phase 1 — Foundation (Weeks 1-3)
- Objectives: schema, RLS, ingest API, in-app + email channels, pgmq queue, retries, preferences v1.
- Deliverables: `notifications-api`, `process-notification-queue`, Realtime inbox, email adapter (Resend), basic preference center.
- Dependencies: Email Templates module, Branding tokens, i18n bundles.
- Priority: Critical. Complexity: High.
- Validation: end-to-end welcome + password reset via API + inbox; unit + integration tests green.

### Phase 2 — Scheduling, digests, quiet hours (Weeks 4-6)
- Objectives: `scheduled_at`, digest builder, quiet-hours enforcement, timezone-aware windows.
- Deliverables: `process-notification-schedule`, `process-notification-digest`, preference profile.
- Priority: High. Complexity: Medium.
- Validation: digest correctness tests across timezones + locales.

### Phase 3 — Additional channels + provider failover (Weeks 7-10)
- Objectives: SMS (Twilio), Web Push, Mobile Push (FCM/APNs), Webhook channel via Webhooks module; multi-provider failover for email.
- Deliverables: channel adapters, device registration API, circuit breaker, suppression list.
- Priority: High. Complexity: High.
- Validation: sandbox delivery on every channel; forced failover drill; suppression respected.

### Phase 4 — Rules engine, campaigns, admin governance (Weeks 11-13)
- Objectives: declarative rules, campaign orchestration, DLQ replay, admin console.
- Deliverables: rule editor UI, campaign scheduler, DLQ ops tools.
- Priority: High. Complexity: Medium.
- Validation: rule versioning + rollback; campaign cancel mid-flight; DLQ replay idempotent.

### Phase 5 — Observability, compliance, scale-out (Weeks 14-16)
- Objectives: full metrics/alerts, SOC 2 evidence, per-tenant fairness, regional workers.
- Deliverables: dashboards, alert rules, compliance export, region-aware routing.
- Priority: High. Complexity: Medium.
- Validation: SLO burn rate alerts; GDPR erasure verified; k6 10k rps sustained.

### Phase 6 — AI, Slack/Teams/WhatsApp, journey automation (2027+)
- Objectives: AI channel/time optimizer, additional channels, cross-channel journeys, presence signals.
- Deliverables: `suggest` API for rules, Slack/Teams/WhatsApp adapters, journey DSL, presence integration.
- Priority: Medium. Complexity: High.
- Validation: AI proposals land only in `draft`; journey correctness tests; adapter conformance suite.

---

## 24. Future Readiness

- **AI-powered optimization** — per-recipient send-time and channel selection models, gated behind tenant policy.
- **Intelligent channel selection** — chooses among allowed channels based on engagement history and cost.
- **Smart send-time optimization** — learns each recipient's active windows; falls back to timezone default.
- **Cross-channel campaign orchestration** — journeys with waits, branches, and re-entry across email/SMS/push/in-app.
- **Real-time presence detection** — signals from Realtime and app-active status feed into channel choice.
- **Customer journey automation** — DSL over the rules engine; visual editor; observable per-step.
- **Enterprise messaging hub** — unified inbound + outbound view across channels for enterprise tenants.
- **Omnichannel communication platform** — expose the notification pipeline as a public API for customer-owned dispatch.
- **Predictive delivery analytics** — bounce/complaint likelihood scoring pre-send; adaptive throttling.
- **Unified communication center** — one preference and inbox surface spanning notifications, chat, and support conversations.
