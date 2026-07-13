# doctools-sdk

Typed Python client for the DocTools REST v1 API.

## Install

```bash
pip install doctools-sdk
```

## Usage

```python
from doctools_sdk import DocToolsClient, ApiError

client = DocToolsClient(
    base_url="https://YOUR_PROJECT.supabase.co/functions/v1/rest-v1",
    api_key="dt_live_...",
)

me = client.me()
tools = client.list_tools(limit=20)
for tool in client.paginate("/v1/tools", limit=100):
    print(tool["slug"])

try:
    client.create_webhook(workspace_id="...", url="...", events=["*"], secret="...")
except ApiError as e:
    print(e.status, e.problem["type"], e.correlation_id)
```

## Features

- Bearer JWT or API key auth
- `X-Correlation-Id` propagation
- Idempotency-Key on mutations
- Retries with exponential backoff on 429 / 5xx
- RFC 7807 `problem+json` errors mapped to `ApiError`

## License

MIT.
