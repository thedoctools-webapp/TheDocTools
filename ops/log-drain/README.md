# Wiring the log-drain forwarder

The `log-drain` edge function ingests structured client logs, writes them to
`public.service_logs`, and optionally forwards each batch to an external
observability sink.

## Enable forwarding

Set two secrets on the edge function environment:

| Secret                     | Purpose                                                                 |
| -------------------------- | ----------------------------------------------------------------------- |
| `LOG_DRAIN_WEBHOOK_URL`    | HTTPS endpoint that accepts `POST` with `{ source, batch: [...] }`.     |
| `LOG_DRAIN_WEBHOOK_TOKEN`  | Optional bearer token; sent as `Authorization: Bearer <token>`.         |

The forwarder times out after 2s and swallows all failures — the primary write
to `service_logs` is authoritative.

## Payload shape

```json
{
  "source": "doctools.log-drain",
  "batch": [
    {
      "name": "web_vital",
      "level": "info",
      "message": "LCP=2100",
      "meta": {
        "correlation_id": "…",
        "ip": "…",
        "ua": "…"
      }
    }
  ]
}
```

Each row is already scrubbed of `password | secret | token | api_key |
authorization | cookie` keys.

## Reference sinks

- **Better Stack**: `https://in.logs.betterstack.com`, token = source token.
- **Datadog**: `https://http-intake.logs.datadoghq.com/api/v2/logs`, token = API key.
- **Loki (Grafana Cloud)**: use the promtail push URL; wrap in a tiny relay if you need JSON→Loki reshape.

## Correlation

The browser sends `X-Correlation-Id` and `X-Session-Id` on every REST call
(`src/lib/correlation.ts`). The `rest-v1` function echoes `X-Correlation-Id`
on every response and every problem+json body, so a single ID follows a
request from click → fetch → edge function → row in `service_logs` → sink.

The log entries drained here carry the same ID in `meta.correlation_id`; use
it as the join key when querying the external tool.
