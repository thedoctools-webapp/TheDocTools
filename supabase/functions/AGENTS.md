# supabase/functions
- Private-address checks (`_shared/ssrf.ts`) parse the address and match its bits against ranges, and refuse an address that cannot be read; never compare how the text starts | the same private address can be spelled many ways.
- Workflow branch conditions are read by `_shared/branch-expression.ts` (comparisons over `input` and `runInput` data only); no handler uses `new Function` or `eval` | a stored expression ran as code beside the service credentials.
- Admin tables that hold secrets or sit behind a two-factor screen check `session_is_aal2()` (directly or via `has_permission`) in the row policy, and private keys are not selectable by browser roles at all | a screen gate is skipped by a direct request.
- The `super_admin` app role and the system `super_admin` role binding are guarded by BEFORE triggers that accept only an existing super admin (or the service role) | row policies let any admin write roles.
- File records and versions are bound to `<owner id>/...` by database triggers and by `_shared/file-ownership` before any link is signed; browser roles cannot write `file_versions` | a stored path is data and must never point at another user's file.
- Access-rule migrations carry a self-test that acts as simulated users (role + JWT claims), rolls its data back, records to `security_test_runs` and aborts the migration on any failure | a rule read in code is not a rule proven to refuse.
- SCIM runs only in `scim-v2` (every query scoped to the token's organisation); the legacy `scim` handler answers 410 | it kept one user list for all organisations.
