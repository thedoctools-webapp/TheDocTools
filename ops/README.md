# Ops config: dashboards, SLOs, and status page

This folder holds source-of-truth ops artifacts. Everything here is text so it
version-controls cleanly and can be imported into the target tools by CI.

## Layout

| Path                                    | Purpose                                                                              |
| --------------------------------------- | ------------------------------------------------------------------------------------ |
| `dashboards/rest-v1-slo.json`           | Grafana dashboard for the `rest-v1` edge function: latency, error rate, RPS, saturation. |
| `slo/rest-v1.yml`                       | SLO definitions (availability, p95 latency) with error budgets and burn-rate alerts. |
| `status/instatus.yml`                   | Public status page component + subscriber config for Instatus.                       |
| `log-drain/README.md`                   | Wiring the `log-drain` edge function to Better Stack / Datadog / Loki.               |

## SLOs (initial targets)

| Service | Metric              | Target                          | Window   |
| ------- | ------------------- | ------------------------------- | -------- |
| rest-v1 | Availability (2xx/3xx) | 99.9%                        | 30 days  |
| rest-v1 | p95 latency         | < 400ms                         | 30 days  |
| webhook-delivery-pump | Delivery success | > 99.5% within 24h retry window | 30 days |
| outbox-pump | Drain lag (p95)  | < 30s                           | 30 days  |

Alert on **burn rate**, not raw error rate. A 14.4x burn over a 1h window pages;
6x over 6h opens a ticket. This matches the SRE workbook's fast/slow alert pair.
