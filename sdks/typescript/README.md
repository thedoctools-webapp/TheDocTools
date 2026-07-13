# @doctools/sdk

Typed TypeScript client for the DocTools REST v1 API.

## Install

```bash
npm i @doctools/sdk
```

## Usage

```ts
import { DocToolsClient } from "@doctools/sdk";

const client = new DocToolsClient({
  baseUrl: "https://YOUR_PROJECT.supabase.co/functions/v1/rest-v1",
  // Either apiKey OR bearerToken. bearerToken can be sync or async (recommended
  // for Supabase-authenticated apps that refresh sessions).
  apiKey: process.env.DOCTOOLS_API_KEY,
  // bearerToken: async () => (await supabase.auth.getSession()).data.session?.access_token,
});

const me = await client.me();
const { data: tools, meta } = await client.listTools({ limit: 20 });
```

## Features

- Bearer JWT or API key auth
- Automatic `X-Correlation-Id` propagation (per-instance)
- Idempotency-Key support on mutations
- Retries with exponential backoff + jitter on 429/5xx
- RFC 7807 `problem+json` errors mapped to typed `ApiError`
- Cursor pagination via `.paginate()` async iterator

## Error handling

```ts
import { ApiError } from "@doctools/sdk";

try {
  await client.createWebhook({ ... });
} catch (e) {
  if (e instanceof ApiError) {
    console.error(e.status, e.problem.type, e.correlationId);
  }
}
```

## License

MIT.
