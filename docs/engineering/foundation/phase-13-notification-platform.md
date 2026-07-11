# Phase 13 | Enterprise Notification & Communication Platform

Owner: Enterprise Notification & Communication Architecture Board
Horizon: 2026-2035
Depends on: Phases 1-12
Status: Architecture blueprint | design-only | no provider SDKs, no message content

---

## 0. Executive Summary

TheDocTools Notification Platform is the **single, channel-agnostic
communication layer** for every transactional message, security alert, billing
notification, AI update, workflow event, webhook, and collaboration message.
It is designed to scale to **hundreds of millions of notifications per day**
across **email, SMS, web/mobile/desktop push, in-app feed, and webhooks**,
with enterprise-grade reliability, privacy, and compliance.

Guiding principles:

- **Event-first** | services emit events; Notification decides channel/audience/timing.
- **Channel + provider agnostic** | `ChannelAdapter` + `ProviderAdapter` interfaces.
- **Reliable by construction** | outbox + at-least-once + idempotent delivery.
- **Privacy by design** | consent, quiet hours, frequency caps enforced centrally.
- **Observable** | every send has a trace, a delivery timeline, and an SLA.
- **Compliance native** | GDPR / CCPA / CAN-SPAM / CASL / HIPAA-ready.

Readiness: **89/100** | **GO** for Phase 14.

---

## 1. Enterprise Communication Architecture Blueprint

```text
   Services (Auth, Billing, AI, Tool, CMS, Files, Admin, API …)
                       │  emit domain events
                       ▼
                ┌──────────────────────────┐
                │   notification-router    │  subscribes to outbox
                │  (event → notif spec)    │  applies rules / templates
                └──────────────────────────┘
                       │
                       ▼
        ┌────────────── Notification Core ──────────────┐
        │  preferences • consent • quiet hours • caps   │
        │  template resolver • personalization • i18n   │
        │  scheduler • campaign engine • rate control   │
        │  suppression • dedup • priority               │
        └───────────────────────────────────────────────┘
             │        │        │        │        │
             ▼        ▼        ▼        ▼        ▼
          Email     SMS     Push      In-App   Webhook
        adapter  adapter  adapter    (feed)   dispatcher
             │        │        │        │        │
        SES/SG/  Twilio/  FCM/APNs/  Realtime  HTTPS
        Mailgun  GwyAPI/  Web Push   channel   subscribers
        /Postmark Vonage  /Windows
             │        │        │        │        │
             └────────┴────┬───┴────────┴────────┘
                           ▼
                Delivery Tracking + Analytics
             (bounces, opens, clicks, receipts, DLQ)
                           │
                           ▼
                 Outbox → Analytics (Phase 10)
```

Runtime: Supabase Postgres + Edge Functions; hot paths use `outbox_events` +
`claim_outbox_batch`; realtime via Supabase Realtime channels; templates in
`email_templates` and a new `message_templates`.

---

## 2. Email Platform (Task 1)

- **Categories**: transactional, security, billing, AI, workflow, marketing (opt-in).
- **Adapter registry**: SES (default), SendGrid, Mailgun, Postmark; per-tenant + per-category routing.
- **Sending domains**: per-tenant subdomains (white-label from Phase 4);
  DKIM (2048-bit), SPF, DMARC (`p=quarantine` → `reject` after 30 days clean).
- **BIMI** for marketing tenants with verified logo.
- **HTML + text**: both required for transactional; MJML source in templates.
- **Attachments**: signed File Platform URLs preferred; inline < 5 MB only.
- **Personalization**: safe Liquid subset; strict variable allow-list per template.
- **Localization**: per-user locale; template variants keyed `(template, locale)`.
- **Suppression**: global list (`email_suppressions`) for hard bounces, complaints, manual unsubscribes; checked pre-send.
- **Bounce / complaint**: provider webhook → normalizer → suppression + user preferences update.
- **Warm-up**: new IP pools ramp per RFC 8461; deliverability adapter tracks reputation.
- **Reputation monitoring**: seed-list (Litmus/GlockApps) sampled daily; alert on inbox-placement < 90%.

---

## 3. SMS Platform (Task 2)

- **Adapter registry**: Twilio, Vonage, MessageBird, GatewayAPI (EU),
  Amazon SNS; routing per country/regulation/cost.
- **Categories**: OTP, transactional alerts, marketing (opt-in only).
- **OTP**: dedicated adapter path with 60 s TTL, 3-attempt cap, per-number rate limit.
- **Sender**: alphanumeric where allowed, short/long codes in US/CA, toll-free 10DLC compliant.
- **Compliance**:
  - US 10DLC brand + campaign registration required; enforced in adapter.
  - EU/UK: keyword STOP/UNSTOP/HELP mandatory; suppression persisted.
  - India DLT template registration; per-header entity id.
  - Canada CASL express consent.
- **Localization**: content localization per template + destination country restrictions.
- **Scheduling**: respect destination local time + business hours + regulatory quiet windows.
- **Cost tracking**: per-message price captured; monthly rollup to FinOps.
- **DLR** (delivery receipts) normalized to canonical status set.

---

## 4. Push Notification Platform (Task 3)

- **Web push**: VAPID + service worker (already present); topics stored in
  `push_subscriptions_web`.
- **Mobile**: FCM (Android + iOS via FCM proxy) and APNs (token-based JWT).
- **Desktop**: Windows Notification Service, macOS APNs, Linux via web push.
- **Rich notifications**: image, action buttons, deep link with signed token.
- **Silent pushes**: background sync only, rate-capped (< 3/day/device).
- **Badge updates**: per-app badge count synced with in-app unread.
- **Segmentation**: topic + attribute (tenant, plan, locale, device); server-side computation, never leak PII to device.
- **Localization**: payload title/body resolved from template + user locale.
- **Delivery analytics**: sent/delivered/opened via provider callbacks + client SDK ping.
- **Retention**: device tokens revoked on 3 consecutive `NotRegistered` results.

---

## 5. In-App Notification Center (Task 4)

Extends existing `notifications`, `notification_preferences`, `notification_digests`.

```sql
-- current table is user-scoped; extend for org/workspace + priority + category
alter table notifications add column
  priority text default 'normal',   -- low|normal|high|urgent
  category text,                    -- security|billing|ai|workflow|social|system
  expires_at timestamptz,
  archived_at timestamptz,
  correlation_id uuid;
```

- **Feed**: paginated inbox, filter by category/priority/read state, mentions view.
- **Realtime**: Supabase Realtime channel `notifications:{user_id}` for push-to-open apps.
- **Activity stream**: unified with follows/comments/mentions/workflow events (Phase 5/7).
- **Read state**: `read_at`, `seen_at`; batched updates from client.
- **Priority + grouping**: urgent bypasses digests; low collapses into daily digest.
- **Search**: FTS on title + body; scoped by user.
- **Archive**: soft (`archived_at`), retained 365 d, then purged.
- **Cross-device sync**: read/seen state propagates via realtime.

---

## 6. Webhook Delivery Platform (Task 5)

Extends `webhooks` + `webhook_deliveries` + Phase 11 webhook framework.

- **Registry**: per-tenant endpoints with signing secret (rotated ≤ 90 d), event allow-list, filter expression (JMESPath), version pin.
- **Signing**: HMAC-SHA256 `X-DTK-Signature: t=…,v1=…`; 5-min replay window.
- **Retry**: 8 attempts, exponential + jitter, `Retry-After` respected.
- **DLQ + replay**: portal UI to replay range or single event.
- **Ordering**: best-effort per aggregate key; strict ordering opt-in via serialized queue.
- **Payload versioning**: envelope `{ id, type, version, data, occurred_at }`; endpoint pins major.
- **Dead-letter**: automatic after retry exhaustion; on-call alert if > 50 in 15 min.
- **Consumer health**: rolling success rate per endpoint; auto-disable at < 50 % over 24 h with owner email.
- **Delivery logs**: `webhook_deliveries` retained 30 d hot, 365 d archived.

---

## 7. Template Management (Task 6)

```sql
message_template(
  id, tenant_id, code, channel,     -- email|sms|push|inapp|webhook
  category, description,
  status,                            -- draft|in_review|published|archived
  latest_version, created_at, created_by
)
message_template_version(
  template_id, version, locale,
  subject, body_html, body_text, payload_schema jsonb,
  variables jsonb,                   -- allow-list w/ types
  approved_by, approved_at, published_at,
  immutable                          -- once published
)
```

- **Reuse**: existing `email_templates` becomes a view over `message_template` (channel=email).
- **Variables**: schema-validated at render; missing var → send blocked, alert owner.
- **Dynamic blocks**: partials + conditionals (safe Liquid subset).
- **Localization**: `(template, locale)` variants; fallback chain locale → language → default.
- **Versioning**: immutable published versions; content edits require new version + approval.
- **Approval workflow**: draft → review (peer + compliance for marketing) → publish.
- **Preview + test**: portal render with sample vars, seed-list send, spam-check preview.
- **Analytics**: per-template deliverability, open, click, unsubscribe, conversion.
- **Archive**: after 180 d with zero sends.

---

## 8. Scheduling & Campaign Engine (Task 7)

```sql
notification_schedule(
  id, spec jsonb,           -- audience, template, channel, vars
  send_at, timezone, business_hours jsonb,
  recurrence jsonb,         -- rrule
  rate_per_min int, priority text,
  status, created_by, created_at
)
notification_campaign(
  id, name, spec_ids uuid[], utm jsonb, budget_cents,
  starts_at, ends_at, status
)
```

- **Immediate / delayed / scheduled / recurring** (RRULE) via `pg_cron` + workers.
- **Time zone aware**: send at recipient local time; DST safe.
- **Business hours + quiet hours**: template-level + user-level; escalation for urgent only.
- **Rate control**: per-channel + per-provider caps; token-bucket via `check_rate_limit`.
- **Batch processing**: worker claims batches via `claim_outbox_batch`.
- **Automation triggers**: event → rule → schedule; rules stored in `notification_rules`.
- **Calendar**: iCal export for scheduled campaigns; admin view.
- **Retry scheduling**: transient failure → exponential backoff with cap.

---

## 9. Delivery Tracking (Task 8)

```sql
delivery(
  id, correlation_id, tenant_id, user_id,
  channel, provider, template_id, template_version,
  status,           -- queued|sent|delivered|opened|clicked|failed|bounced|complained
  provider_message_id, error_code, error_detail,
  sent_at, delivered_at, first_opened_at, last_clicked_at,
  ip inet, ua, geo jsonb, device jsonb,
  cost_micros bigint, currency
)
delivery_event(delivery_id, kind, at, meta jsonb)
```

- **Normalized status ladder** across providers.
- **Open/click tracking**: pixel + link wrapper with signed token; opt-out for privacy-sensitive tenants.
- **SLA monitoring**: p95 send-to-delivered per channel; alerts on breach.
- **Per-channel dashboards**: open, click, bounce, complaint, unsub, spam.
- **User-level timeline**: view all sends to a user (admin support tool).
- **Aggregation**: rollups to Phase 10 gold marts.

---

## 10. Preferences & Consent (Task 9)

Extends `notification_preferences`, `notification_unsubscribe_tokens`.

```sql
notification_preference(
  user_id, tenant_id,
  channel,             -- email|sms|push|inapp|webhook
  category,            -- security|billing|ai|workflow|marketing|...
  enabled, digest,     -- realtime|hourly|daily|weekly|off
  quiet_hours jsonb,   -- {tz, start, end, days[]}
  frequency_cap jsonb, -- {per_day, per_week}
  updated_at
)
consent_record(
  user_id, tenant_id, purpose, channel,
  granted, granted_at, revoked_at,
  source,              -- signup|portal|import|api
  ip inet, ua, region, proof_hash
)
```

- **Security notifications** cannot be disabled; UI hides toggle with rationale.
- **Marketing** requires explicit opt-in (double opt-in for EU/CA/AU).
- **Quiet hours** honored except for urgent priority.
- **Frequency caps** enforced globally + per-category.
- **Org / workspace policies**: admin can require certain notifications for members (e.g. billing to admins).
- **Regional compliance**: EU/UK PECR opt-in default; US CAN-SPAM opt-out ok; Canada CASL express consent + record proof.
- **Unsubscribe**: one-click (`List-Unsubscribe` header + POST) + token-based portal link.
- **Preference API**: `/v1/notify/preferences` (GET/PATCH), audit-logged.
- **GDPR/CCPA**: preferences included in DSR export; deletion cascades to consent history (retained pseudonymized for legal proof).

---

## 11. Notification API Standards (Task 10)

All under `/v1/notify/*` on Phase 11 API platform.

- `POST /v1/notify/send` — send by template + audience (idempotency required).
- `POST /v1/notify/broadcast` — segmented broadcast (admin scope).
- `GET/PATCH /v1/notify/preferences` — self or admin-of-tenant.
- `GET /v1/notify/inbox` — in-app feed.
- `POST /v1/notify/inbox/{id}/read|archive`.
- `GET /v1/notify/deliveries/{id}` — status + timeline.
- `POST /v1/notify/templates` — with approval workflow.
- `POST /v1/notify/schedules` — schedule + campaign management.
- `POST /v1/notify/webhooks` — endpoint registration.

Inherits from Phase 11: RFC 7807 errors, cursor pagination, `Idempotency-Key`
mandatory on POST, OpenAPI 3.1 + SDK codegen, HMAC-signed outbound webhooks.

---

## 12. Domain Event Catalog (Task 13)

Versioned (`vN`), registered in schema registry, emitted via outbox, consumed
by Analytics + Notification itself.

| Event | Notes |
|---|---|
| `notify.send.requested/queued/sent/delivered/failed` | per delivery |
| `notify.open/click/complaint/bounce/unsubscribe` | per delivery |
| `notify.preference.updated` | user + tenant + category |
| `notify.consent.granted/revoked` | with proof metadata |
| `notify.template.published/deprecated` | template + version |
| `notify.campaign.started/paused/completed` | campaign id |
| `notify.schedule.created/updated/canceled` | schedule id |
| `notify.webhook.registered/delivered/failed/dlq` | endpoint + delivery |
| `notify.suppression.added/removed` | list + reason |
| `notify.digest.assembled` | user + period + item_count |

---

## 13. Monitoring & Observability (Task 11)

- **RED per channel**: send rate, error rate, latency (queued → provider → delivered).
- **Deliverability KPIs**: bounce rate < 2 %, complaint rate < 0.1 %, open rate baseline, unsub rate.
- **Queue health**: outbox depth, retry backlog, DLQ size.
- **Per-provider**: success rate, latency, cost/1000, quota consumption.
- **SLOs**:
  - Transactional email queued→provider p95 < 5 s.
  - Push queued→delivered p95 < 3 s.
  - SMS OTP p95 < 8 s.
  - In-app fanout p95 < 500 ms.
- **Alerts**: bounce/complaint threshold, provider outage, DLQ growth, quota exhaustion, deliverability drop.
- **Tracing**: OTEL from originating event through send → provider → callback.
- **Dashboards**: per-tenant, per-channel, per-template, per-provider; executive engagement scorecard.

---

## 14. Security, Compliance & Governance (Task 12)

- **Encryption**: TLS 1.3 in transit, AES-256 at rest; envelope encryption for tokens/secrets.
- **Secrets**: Lovable Cloud secrets; per-provider, per-env; rotation quarterly.
- **Access control**: RBAC (Phase 6) — notify.viewer, notify.operator, notify.admin, notify.compliance.
- **Tenant isolation**: RLS on all notification tables; per-tenant sending domains + suppression lists.
- **Message signing**: outbound webhook HMAC; DKIM for email; short-lived signed deep links.
- **Audit**: every preference change, template publish, campaign send, suppression edit → `audit_logs` (7 y).
- **Data retention**: delivery rows 30 d hot / 365 d archive; PII scrubbed at archive.
- **Data residency**: per-tenant region pinning (Phase 16); routes to regional providers.
- **Spam / abuse**: content scanner + reputation monitor; auto-throttle on spike; abuse mailbox monitored.
- **Compliance**: SOC 2, ISO 27001 A.13/A.18, GDPR (consent + DSR), CCPA (do-not-share), CAN-SPAM (physical address + unsub), CASL (express consent proof), HIPAA-readiness (BAA-eligible providers + PHI redaction).

---

## 15. Communication Intelligence (Task 13)

- **Send-time optimization**: per-user model predicting best hour/day; fallback to segment default.
- **Channel recommendation**: choose channel most likely to be engaged based on recent behavior + preference.
- **Personalization intelligence**: variable suggestion + copy variants (via Phase 9 AI); guardrailed to approved templates.
- **Engagement prediction**: click/open probability per (user, template) — used to suppress low-value sends.
- **Fatigue detection**: rolling engagement drop → auto-tighten frequency cap + surface warning.
- **AI summaries**: daily digest headline generation from queued items.
- **Communication health score** per tenant: deliverability + engagement + fatigue index.
- **Executive reporting**: monthly board packet, per-tenant scorecard, cost per engaged user.
- All AI features flow through Phase 9 governance (moderation, credits, audit).

---

## 16. Scalability Strategy

- Stateless workers; horizontal scale via Deno isolates.
- Outbox partitioned by day + hash(topic).
- Provider fan-out sharded by (tenant, channel).
- Redis / Upstash for hot rate-limit buckets when > 1 k QPS.
- Multi-region: regional worker pools honoring residency; cross-region async replication.
- Push token store sharded by device platform.
- Target: 300 M notifications/day steady, 1 M/min burst.

---

## 17. Disaster Recovery Strategy

- **RTO 15 min, RPO 1 min** for send pipeline.
- Provider failover per channel (email: SES → SendGrid → Mailgun; SMS: Twilio → Vonage).
- Outbox durability: PITR 30 d + hourly cross-region snapshot.
- Runbooks: provider outage failover, DLQ drain, template rollback, suppression restore.
- Quarterly DR drill including full outbox replay from cold storage.
- Idempotency + at-least-once guarantees; consumers must be idempotent (documented).

---

## 18. Deliverability Optimization Strategy

- Warm-up new IPs/domains per RFC 8461 schedule.
- Enforce DKIM/SPF/DMARC + BIMI + TLS-RPT + MTA-STS.
- Separate reputation pools per category (transactional vs marketing).
- Seed-list tests daily; inbox placement alert < 90 %.
- Engagement-based sunset: prune subscribers with zero opens in 180 d.
- Complaint feedback loops enrolled with all major mailbox providers.
- Suppression sync across providers within 60 s.
- SMS: country-specific route tuning; monthly cost/quality review.

---

## 19. Enterprise Readiness Assessment

| Dimension | Score |
|---|---|
| Reliability + DR | 9 |
| Multi-channel coverage | 9 |
| Provider agnosticism | 9 |
| Preferences + consent | 9 |
| Deliverability | 9 |
| Observability | 9 |
| Security + compliance | 9 |
| Scalability | 9 |
| Developer experience | 9 |
| Intelligence + optimization | 8 |
| **Total** | **89/100** |

**Verdict**: **GO** for Phase 14.

---

## 20. Performance Assessment

- Send request → queue: p95 < 100 ms.
- Queue → provider: p95 < 5 s (email/sms), < 3 s (push), < 500 ms (in-app).
- Provider callback ingest: 50 k events/s per replica.
- Template render: p95 < 20 ms (cached), < 100 ms (cold).
- Preference read: p95 < 10 ms (cached).

---

## 21. Risk Assessment

| Risk | Impact | Mitigation |
|---|---|---|
| Provider outage | delivery loss | multi-provider adapter + failover |
| IP reputation damage | mass block | pool separation + rate ramp + monitoring |
| Consent violation | fines | central preference gate + audit + region rules |
| Template injection | XSS / phishing | safe Liquid subset + variable allow-list |
| Notification fatigue | churn | fatigue detection + frequency caps |
| Webhook secret leak | replay/fraud | rotation + timestamp verification + IP allow-list |
| PII in delivery logs | GDPR | scrub at archive + retention policy |
| Cost blowout | budget | per-channel cost caps + FinOps alert |

---

## 22. Technical Debt Prevention Strategy

- **One adapter interface** per channel and per provider — no SDK bleed into services.
- **All sends via `/v1/notify/send`** — services never call providers directly.
- **Templates as versioned artifacts**; content changes require new version.
- **Preferences authoritative** — no bypass flag except `security` category.
- **Contract on every event** in schema registry.
- **Quarterly notification review** — dead templates archived, unused endpoints purged, provider mix rebalanced.

---

## 23. Future Roadmap (2026-2035)

- **2026 H1**: Email + in-app + web push GA; preferences center; suppression; DKIM/SPF/DMARC.
- **2026 H2**: SMS GA; template versioning + approval; scheduling engine; unified delivery tracker.
- **2027**: Mobile push (FCM/APNs); campaign engine; send-time optimization v1; multi-provider failover.
- **2028**: WhatsApp Business, RCS, Slack/Teams channels; regional data residency GA.
- **2029**: AI-driven personalization + fatigue prevention; predictive engagement.
- **2030**: On-device intelligent digests; unified inbox across channels.
- **2032**: Autonomous deliverability tuning; per-user optimal-channel model.
- **2035**: Agent-to-agent messaging protocol interop.

---

## 24. Top 100 Recommendations (summary buckets)

1-10 **Architecture**: event-first, channel adapters, provider adapters,
outbox at-least-once, idempotency mandatory, dedup by correlation id,
central preference gate, priority ladder, DLQ on every channel, tracing everywhere.

11-20 **Email**: DKIM 2048 + SPF + DMARC + BIMI, per-tenant sending domain,
category-separated pools, seed-list monitor, MJML source, HTML+text mandatory,
suppression sync, complaint FBL, engagement sunset, warm-up ramp.

21-30 **SMS**: 10DLC/DLT/CASL compliance, OTP dedicated path, keyword STOP,
per-country routing, cost tracking, DLR normalization, business-hours respect,
provider failover, throttling per short code, fraud/pumping detection.

31-40 **Push**: VAPID web push, FCM+APNs mobile, per-topic subscriptions,
signed deep links, badge sync with inbox, silent-push cap, rich payloads,
device-token pruning, per-platform analytics, opt-in prompt UX guardrails.

41-50 **In-app**: realtime channels, category + priority, mentions + activity,
digest options, archive + retention, read/seen sync, unified feed, search FTS,
badge counter, cross-device consistency.

51-60 **Webhooks**: HMAC signing + rotation, timestamp anti-replay, filter
expressions, DLQ + replay UI, versioned envelope, per-endpoint health,
concurrency cap, SSRF filter, auto-disable unhealthy, delivery analytics.

61-70 **Templates**: immutable versions, approval workflow, locale variants,
variable allow-list, safe Liquid subset, preview + seed test, spam check,
per-template analytics, deprecation SLAs, archive after zero-send window.

71-80 **Scheduling**: RRULE, TZ-aware, quiet hours, frequency caps, business
hours, rate control, campaign engine, automation rules, retry backoff,
calendar visibility.

81-90 **Preferences + consent**: security uncancelable, double opt-in EU/CA,
per-category granularity, quiet hours, digests, proof-of-consent, GDPR export,
one-click unsubscribe, org policy overrides, audit every change.

91-100 **Governance**: RLS everywhere, PII scrub at archive, region pinning,
provider secrets rotated 90 d, spam/abuse throttle, fatigue detection,
health score per tenant, cost per engaged user KPI, quarterly template review,
DR drill quarterly.

---

## 25. Go / No-Go Assessment for Phase 14

- All channels, preferences, templates, scheduling, tracking, webhooks,
  compliance, and intelligence surfaces designed for real workloads.
- Provider + channel agnosticism preserved through adapter interfaces.
- Compliance posture explicit across GDPR/CCPA/CAN-SPAM/CASL/HIPAA.
- Known follow-ups (WhatsApp/RCS, autonomous deliverability) scheduled.
- **Decision: GO** for **Phase 14 | Enterprise Integration & Marketplace Platform**.

---

## 26. Compatibility with Phases 1-12

- **1 Foundation**: outbox, correlation, logging, exceptions reused.
- **2 Bounded Contexts**: Notification is its own context; consumes events, never touches other domains' tables.
- **3 Identity**: recipient identity + email/phone/verification from Auth.
- **4 Organization**: per-tenant sending domains + org policy overrides.
- **5 User**: preferences + inbox anchored on user + workspace.
- **6 Authorization**: RBAC gates admin surfaces; `authorize()` on send-broadcast.
- **7 Tool Platform**: workflow events emit notifications via router.
- **8 File Platform**: attachments and digest assets served via signed URLs.
- **9 AI Platform**: personalization + digest AI runs through governed gateway.
- **10 Analytics**: every delivery event feeds the pipeline; engagement KPIs in semantic layer.
- **11 API Platform**: `/v1/notify/*` on shared gateway with all standard middleware.
- **12 Billing**: billing events trigger notifications; cost per channel feeds FinOps.

No duplication. No bypass. Every user-facing communication flows through this platform.
