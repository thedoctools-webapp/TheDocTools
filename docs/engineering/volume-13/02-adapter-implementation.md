# Cloud Storage Adapters | Implementation Notes

**Status:** Shipped (Wave 7)
**Location:** `supabase/functions/_shared/storage/adapter.ts`

## Overview

The `StorageAdapter` contract in `supabase/functions/_shared/storage/adapter.ts` gives every edge function the same API surface regardless of the underlying object store. Call sites never see provider-specific SDKs.

```ts
import { createStorageAdapter } from "../_shared/storage/adapter.ts";

const storage = createStorageAdapter();          // reads STORAGE_PROVIDER env
await storage.put({ key, body, contentType });
const url = await storage.signedDownloadUrl(key, { expiresIn: 900 });
```

## Providers

| Provider | Class | Notes |
|----------|-------|-------|
| Supabase Storage (default) | `SupabaseStorageAdapter` | Uses the built-in JS SDK; no extra secrets. |
| AWS S3 | `S3CompatibleAdapter` (`provider: "s3"`) | Native SigV4, virtual-host style URLs. |
| Cloudflare R2 | `S3CompatibleAdapter` (`provider: "r2"`) | S3-compatible; `region: "auto"`, path-style URLs. |
| MinIO / self-hosted | `S3CompatibleAdapter` (`provider: "minio"`) | Path-style URLs, custom endpoint. |

## Environment configuration

Selected by `STORAGE_PROVIDER`. Falls back to Supabase Storage when unset, so existing tools keep working without any config change.

For S3-compatible providers, set:

- `STORAGE_PROVIDER` = `s3` | `r2` | `minio`
- `STORAGE_BUCKET`
- `STORAGE_ENDPOINT`
- `STORAGE_REGION` (defaults to `auto`, correct for R2)
- `STORAGE_ACCESS_KEY_ID`
- `STORAGE_SECRET_ACCESS_KEY`

All values live in edge-function secrets. Rotate via `add_secret`/`update_secret`; never commit them.

## Contract

```ts
interface StorageAdapter {
  put(input): Promise<{ key; etag? }>;
  get(key): Promise<Uint8Array>;
  head(key): Promise<StorageObject | null>;
  delete(key): Promise<void>;
  list(prefix, limit?): Promise<StorageObject[]>;
  signedUploadUrl(key, opts?): Promise<string>;
  signedDownloadUrl(key, opts?): Promise<string>;
}
```

Presigned URLs are computed locally via SigV4 for S3-compat providers, so we never proxy bytes through the edge function for large uploads/downloads.

## Migration path

1. **Now (default):** every function uses Supabase Storage via the adapter. No behavior change.
2. **Opt-in per environment:** set `STORAGE_PROVIDER=r2` (or `s3`/`minio`) plus credentials in the target environment's secrets. Restart edge functions.
3. **Dual-write / backfill (optional):** for cutover, run a one-off job that lists `supabase` keys and `put()`s into the new provider, then flip `STORAGE_PROVIDER`.

## Not in scope

- Multipart uploads (>5 GB) | fine for current tool sizes; add when needed.
- Lifecycle rules and replication | configure at the provider level, not in code.
- Client-side direct-to-S3 upload UI | uses `signedUploadUrl()` today via an edge function proxy for signing.
