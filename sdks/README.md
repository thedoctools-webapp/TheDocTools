# DocTools SDKs

Client libraries for the DocTools REST v1 API. Both SDKs share the same surface
and error contract (RFC 7807 `problem+json`) and stay in lockstep with the
in-app client at `src/lib/api/restV1.ts`.

| Language   | Path                 | Package         |
| ---------- | -------------------- | --------------- |
| TypeScript | `sdks/typescript/`   | `@doctools/sdk` |
| Python     | `sdks/python/`       | `doctools-sdk`  |

## Regenerating from OpenAPI

Both SDKs are handwritten thin layers, not generator output. The reason is
control over auth (Supabase session tokens), correlation-id propagation, and
retry/idempotency behavior. When the REST v1 surface grows:

1. Update `supabase/functions/_shared/rest-v1/openapi.ts`.
2. Add the endpoint helper to `src/lib/api/restV1.ts`.
3. Mirror the helper into `sdks/typescript/src/index.ts` and
   `sdks/python/src/doctools_sdk/client.py`.
4. Bump the SDK version in `package.json` / `pyproject.toml`.

The OpenAPI document at `/v1/openapi.json` remains the source of truth for
external consumers and drives the docs site + `openapi-diff` CI check.

## Publishing

Release is gated on CI green + a semver tag matching the package version. Both
packages target public registries (npm, PyPI).
