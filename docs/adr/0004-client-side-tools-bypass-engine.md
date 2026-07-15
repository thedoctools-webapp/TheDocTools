# ADR 0004 | Client-side tools bypass the engine

- Status: Accepted
- Date: 2026-07-15
- Related: ADR 0003 (Execution Engine)

## Context

TheDocTools ships two classes of tools:

1. **Server-only** — the work must run on infrastructure we control (LLM calls, licensed OCR, storage-heavy conversion). Examples: `ai-summarize`, `ai-extract`.
2. **Client-side** — the work runs entirely in the browser for privacy and cost (PDF merge/split, image resize, EXIF strip). No file bytes leave the user's device.

The Execution Engine (ADR 0003) is designed as the single control plane. That is a natural fit for server tools, but forcing client tools through the same execution boundary would require uploading user content to our servers just to record an audit row. That contradicts the project's "client-side processing only" privacy constraint.

## Decision

Client-side tools **do not perform their work inside the Execution Engine**. They keep their in-browser processing path as the source of truth for correctness and privacy. When the engine feature flag is on for a client tool, the browser additionally records a **telemetry-only execution** through `useEngineTool`:

- `params` carries metadata only (file count, mode, byte size totals) — never file bytes or content-derived hashes.
- The worker sees the tool is not `serverOnly` and marks the job succeeded immediately with no processing.
- Cache, retry, and dead-letter policies are effectively inert for these tools.
- Quotas, rate limits, and feature-flag gates still apply — they are enforced pre-enqueue and are the only reason to record the row.

Server tools continue to run entirely inside the engine, unchanged.

## Consequences

**Positive**
- Privacy invariant preserved: client-only tools never transmit user content.
- Uniform admin console — every tool run shows up in the executions table with its status, quota debit, and correlation id.
- Rollout, quota, and rate-limit knobs work identically across both classes.
- The engine's observability surface (SLOs, dashboards, alerts) reflects real user activity.

**Negative**
- Two success models to reason about: "worker acknowledged" vs "worker produced an artifact." The registry `serverOnly: true|false` flag is the discriminator.
- Cache is unused for client tools; that is fine — the tool is deterministic on the client and re-runs are cheap.
- Retry semantics differ: client tools cannot be replayed server-side, only re-invoked from the browser. `POST /retry` on a client-tool execution creates a new queued row but the browser must re-drive the work.

**Neutral**
- The dual-path approach in `MergePdf.tsx` / `SplitPdf.tsx` uses `useEngineTool().run(...)` in a fire-and-forget wrapper so any telemetry failure never blocks the local processing.

## Alternatives considered

- **Force every tool through a server worker.** Rejected: violates the client-side privacy constraint and would require file uploads for tools whose value proposition is that files never leave the browser.
- **Skip the engine entirely for client tools.** Rejected: we lose unified quotas, unified admin visibility, and the ability to rate-limit abuse.
- **Emit only outbox events, no `tool_executions` row.** Rejected: correlation with user support cases is much harder without a first-class execution record.

## Compliance

- No new PII flows are introduced by this ADR.
- Client-tool telemetry rows are subject to the same retention policy as other `tool_executions`.
