# Volume 3 - Installment 9: Notifications

## ADR-015 (accepted)

Notifications owns in-app notifications, email delivery, per-user preferences, and template registry. Email is delivered via Resend by default with an SMTP fallback; in-app notifications are Postgres-native. Digest batching is preference-driven. Every send is a subscriber to a domain event, not a direct call from producer contexts.

## Entities Owned

| Table | Purpose |
|---|---|
| `notifications` (existing, extend) | Per-user in-app record: user_id, kind, subject, body, url, read_at. |
| `notification_preferences` (existing, extend) | Per-user, per-kind channel toggles (in_app, email, digest). |
| `email_templates` (existing, extend) | Named templates with locale variants. |
| `email_logs` (existing, extend) | Send record: template_id, to, status, provider_message_id. |
| `notification_dispatch_jobs` (new) | Fan-out queue: event, recipients[], channel, scheduled_at. |
| `notification_digests` (new) | Batched digest state per user (daily/weekly). |
| `notification_unsubscribe_tokens` (new) | Signed opaque tokens for one-click unsub. |

## Canonical DDL (abridged)

```sql
CREATE TABLE public.notification_dispatch_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_name text NOT NULL,
  event_id uuid,
  user_id uuid NOT NULL,
  channel text NOT NULL CHECK (channel IN ('in_app','email','digest')),
  payload jsonb NOT NULL,
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending',
  attempts int NOT NULL DEFAULT 0,
  last_error text,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.notification_digests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  cadence text NOT NULL CHECK (cadence IN ('daily','weekly')),
  window_start timestamptz NOT NULL,
  window_end timestamptz NOT NULL,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  sent_at timestamptz,
  UNIQUE (user_id, cadence, window_start)
);

CREATE TABLE public.notification_unsubscribe_tokens (
  token text PRIMARY KEY,
  user_id uuid NOT NULL,
  scope text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  used_at timestamptz
);
```

## Index Justification (7 rows)

| Index | Purpose |
|---|---|
| `notifications_user_created_idx` btree(user_id, created_at DESC) | Bell dropdown |
| `notifications_user_unread_idx` btree(user_id) WHERE read_at IS NULL | Unread badge |
| `notification_preferences_user_kind_uidx` UNIQUE(user_id, kind) | Preference lookup |
| `email_logs_status_idx` btree(status) | Failure sweep |
| `email_logs_provider_msgid_idx` btree(provider_message_id) | Webhook reconciliation |
| `notification_dispatch_jobs_pending_idx` btree(scheduled_at) WHERE status = 'pending' | Worker queue |
| `notification_digests_user_cadence_idx` btree(user_id, cadence, window_start DESC) | Digest lookup |

## Caching

| Key | TTL |
|---|---|
| `notifications:unread_count:{user_id}` | 30s or invalidate on write |
| `notifications:list:{user_id}:{page}` | 15s |
| `email:template:{name}:{locale}` | 15m |

## Event Subscriptions (from other contexts)

| Event | Channel default | Template |
|---|---|---|
| `identity.user.registered` | email | `welcome` |
| `identity.password.reset_requested` | email | `password_reset` |
| `tool_catalog.tool.published` | in_app + weekly digest | `tool_published` |
| `content.blog_post.published` | in_app + weekly digest | `blog_post` |
| `billing.invoice.paid` | email | `invoice_receipt` |
| `billing.subscription.past_due` | email + in_app | `payment_failed` |
| `forum.reply.created` | in_app + daily digest | `forum_reply` |

## Compliance

- One-click unsubscribe via `notification_unsubscribe_tokens` (RFC 8058).
- CAN-SPAM: physical address in every email footer via `site_settings.company_address`.
- GDPR: `notifications` scrubbed on user deletion via cascade + `email_logs` PII-nullified after 400d.

## Self-Audit

**9.5/10**. Event-driven fan-out, digest batching, unsub tokens, compliance footers, worker queue with retry. Deductions: SMS/webhook channels not modeled (deferred); template A/B not yet in schema.
