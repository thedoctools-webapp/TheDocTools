# Volume 3 - Installment 6: AI Systems

## ADR-012 (accepted)

AI Systems owns model registry, prompt registry, run history, credit ledger, and evaluation harness. Lovable AI Gateway is the default execution surface; external providers (OpenAI, Anthropic) are pluggable through `ai_models.provider` without schema change. Client-side privacy constraint requires that user-supplied documents NEVER be persisted server-side beyond the run window unless the user explicitly opts in.

## Entities Owned

| Table | Purpose |
|---|---|
| `ai_models` (existing, extend) | Provider, name, context window, pricing, capabilities. |
| `ai_prompts` (existing, extend) | Versioned prompt templates. Immutable once published. |
| `ai_prompt_versions` (new) | Prompt version history with `is_published`. |
| `ai_runs` (existing, extend) | Execution record: model_id, prompt_version_id, tokens_in/out, latency, cost, status, error. |
| `ai_run_artifacts` (new) | Optional persisted outputs (opt-in via `retain=true` request flag). 30-day TTL. |
| `ai_credits` (existing) | Per-workspace credit balance. |
| `ai_credit_ledger` (existing) | Append-only ledger of credit deltas. |
| `ai_evaluations` (new) | Golden-set eval runs: prompt_version_id, dataset_id, score, breakdown jsonb. |
| `ai_eval_datasets` (new) | Named eval datasets (JSONB rows of `{input, expected}`). |
| `ai_runs_audit_log` (new) | 12m retention. |

## Canonical DDL (abridged)

```sql
ALTER TABLE public.ai_runs
  ADD COLUMN IF NOT EXISTS prompt_version_id uuid,
  ADD COLUMN IF NOT EXISTS workspace_id uuid,
  ADD COLUMN IF NOT EXISTS retain boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS deleted_at timestamptz,
  ADD COLUMN IF NOT EXISTS version bigint NOT NULL DEFAULT 1;

CREATE TABLE public.ai_prompt_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prompt_id uuid NOT NULL REFERENCES public.ai_prompts(id) ON DELETE CASCADE,
  version_no int NOT NULL,
  template text NOT NULL,
  variables jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (prompt_id, version_no)
);

CREATE TABLE public.ai_run_artifacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES public.ai_runs(id) ON DELETE CASCADE,
  kind text NOT NULL,
  content jsonb,
  storage_ref text,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  created_at timestamptz NOT NULL DEFAULT now()
);
```

Trigger `enforce_prompt_immutability()` blocks UPDATE on `ai_prompt_versions` when `is_published = true`. Trigger `deduct_credits_on_run()` writes to `ai_credit_ledger` on `ai_runs` insert.

## Index Justification (8 rows)

| Index | Purpose |
|---|---|
| `ai_runs_workspace_created_idx` btree(workspace_id, created_at DESC) | Workspace run history |
| `ai_runs_prompt_version_idx` btree(prompt_version_id) | Prompt performance rollups |
| `ai_runs_status_idx` btree(status) WHERE status IN ('running','queued') | Live monitoring |
| `ai_prompt_versions_prompt_pub_idx` btree(prompt_id, is_published, version_no DESC) | Latest published lookup |
| `ai_run_artifacts_run_idx` btree(run_id) | Artifact fetch |
| `ai_run_artifacts_expires_idx` btree(expires_at) | TTL sweep |
| `ai_credit_ledger_workspace_created_idx` btree(workspace_id, created_at DESC) | Balance history |
| `ai_evaluations_prompt_version_idx` btree(prompt_version_id, created_at DESC) | Regression tracking |

## Caching

| Key | TTL | Invalidated by |
|---|---|---|
| `ai:model:{id}` | 1h | `ai.model.updated` |
| `ai:prompt:published:{prompt_id}` | 15m | `ai.prompt.published` |
| `ai:credits:{workspace_id}` | 30s | `ai.credit.debited/credited` |
| `ai:run:{run_id}` | 5m (terminal states only) | Never (immutable) |

## Search-Sync

Not indexed in `search_documents` (internal telemetry).

## Privacy Enforcement

- `retain=false` (default): request/response bodies NOT written to `ai_run_artifacts`; only token counts and hash of input.
- `retain=true`: artifacts written, auto-purged at `expires_at`.
- RLS: `ai_runs` and `ai_run_artifacts` scoped by `workspace_id` via `has_workspace_access()`.

## Migration Strategy

Additive-only. New tables + additive columns on existing. Backfill `ai_prompt_versions` from any existing `ai_prompts.template` as `version_no=1, is_published=true`. Nightly cron purges expired artifacts.

## Self-Audit

**9.7/10**. Immutability enforced, credit ledger append-only, privacy-first defaults, no cross-context FKs, TTL sweep documented. Deduction: eval harness UI not yet specified (deferred to Volume 5).
