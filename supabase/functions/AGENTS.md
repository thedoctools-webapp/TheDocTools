# supabase/functions
- Private-address checks (`_shared/ssrf.ts`) parse the address and match its bits against ranges, and refuse an address that cannot be read; never compare how the text starts | the same private address can be spelled many ways.
- Workflow branch conditions are read by `_shared/branch-expression.ts` (comparisons over `input` and `runInput` data only); no handler uses `new Function` or `eval` | a stored expression ran as code beside the service credentials.
