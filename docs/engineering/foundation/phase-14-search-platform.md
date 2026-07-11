# Phase 14 | Enterprise Search & Discovery Platform

Version 1.0 | TheDocTools Enterprise SaaS Platform
Status: Architecture Blueprint | Authoritative through 2035
Scope: Design only. No UI, no APIs, no production code.

---

## 1. Executive Search Platform Strategy

TheDocTools requires a single authoritative discovery layer that unifies every searchable entity across the ecosystem: users, organizations, tools, files, AI knowledge, workflows, APIs, marketplace assets, analytics artifacts, and future resources. The Search Platform is designed as an engine-agnostic abstraction that ingests events from the Phase 4 outbox, normalizes them through a central indexing pipeline, and serves lexical, faceted, semantic, and hybrid retrieval to every product surface via the Phase 11 API Gateway.

Strategic pillars:

- Search First | every domain publishes canonical index events; no service queries another domain's database for discovery.
- Engine Agnostic | a `SearchEngineAdapter` interface isolates OpenSearch, Meilisearch, Typesense, Algolia, or pgvector implementations behind stable contracts.
- Relevance Driven | a dedicated relevance service owns ranking, boosts, synonyms, and re-ranking models; product code never hard-codes scoring.
- Secure by Default | tenant, RBAC, ABAC, document-level, and field-level security are enforced at query build time, never at UI time.
- AI Native | hybrid BM25 + dense vector retrieval is a first-class capability, not a bolt-on.
- Observable | every query is traced end-to-end with W3C correlation IDs shared with Phases 10, 11, 13.

Executive posture: build a centralized Search Platform team owning indexing pipeline, relevance service, query planner, analytics, and governance. Domain teams own only their source-of-truth data and the schema mapping contract they publish to Search.

---

## 2. Enterprise Search Architecture Blueprint

```text
+-----------------------------------------------------------------------+
|                       Consumers (Phase 11 API GW)                     |
|   Web | Mobile | CLI | SDKs | AI Agents | Partners | Marketplace     |
+---------------------------+-------------------------------------------+
                            | REST / GraphQL / gRPC (search contracts)
                            v
+-----------------------------------------------------------------------+
|                        Search Query Plane                             |
|  Query Parser | Intent Detector | Security Filter Builder | Planner   |
|  Federated Router | Result Merger | Highlighter | Re-Ranker           |
+---------------------------+-------------------------------------------+
                            |
        +-------------------+---------------------+
        v                   v                     v
+----------------+  +----------------+   +----------------------+
| Lexical Engine |  | Vector Engine  |   | Structured Filters   |
| (OpenSearch)   |  | (pgvector/     |   | (Postgres / OLAP     |
|                |  |  OpenSearch    |   |  facets from P10)    |
|                |  |  k-NN)         |   |                      |
+--------+-------+  +--------+-------+   +----------+-----------+
         ^                   ^                       ^
         |                   |                       |
+--------+-------------------+-----------------------+-----------+
|                    Indexing Control Plane                      |
|  Ingest Router | Schema Registry | Enrichers | Embedding Svc  |
|  Bulk Loader   | Reindex Orch    | DLQ       | Backfill Jobs  |
+--------+-------------------------------------------------------+
         ^
         | Domain Events (outbox, Phase 4)
+--------+-------------------------------------------------------+
|  Users | Orgs | Tools | Files (P8) | AI (P9) | Docs | Billing |
|  Notifications | Analytics | Marketplace | APIs | Workflows   |
+---------------------------------------------------------------+

Cross-cutting: AuthZ (P6) | Observability (P10) | API GW (P11) | Notifications (P13)
```

Architecture principles:

- Two planes | Indexing Control Plane (write) and Query Plane (read) scale independently.
- Engine adapter | every engine call goes through `SearchEngineAdapter` implementations (`OpenSearchAdapter`, `MeilisearchAdapter`, `PgVectorAdapter`, `AlgoliaAdapter`) selected per index at runtime.
- Federation | one logical query can fan out to multiple physical engines and be merged with normalized scores.
- Multi-tenant by construction | tenant_id is a mandatory field on every document and a mandatory filter on every query.

---

## 3. Full-Text Search Framework (Task 1)

Capabilities:

- Document, file content, OCR, metadata, title, description, tag, comments, activity, and global search served through a unified `SearchRequest` contract with `indexes[]`, `query`, `filters`, `facets`, `sort`, `page`, `highlight`.
- Multi-language analyzers per field (ICU tokenizer, language-specific stemmers, CJK segmentation, Arabic normalization). Language auto-detection at index time; per-query language hint supported.
- Unicode NFKC normalization, diacritic folding configurable per index.
- Query features | fuzzy (Damerau-Levenshtein, edit distance 1-2), phrase with slop, boolean (AND/OR/NOT), wildcard (bounded), prefix (edge n-gram at index time), proximity, field boosts, function scoring.
- Highlighting via unified highlighter with fragment size and tag policy defined per index.
- Ranking | BM25F baseline, plus configurable boosts (recency, popularity, ownership, org affinity), plus optional learned re-ranker (Task 9).

Scale posture:

- Target billions of documents via time-partitioned indices for high-volume streams (activity, notifications, audit) and entity indices for canonical objects (users, tools, files).
- Hot/warm/cold tiers; write always to hot, roll over by size/age.

---

## 4. Search Engine Technology Comparison (Task 2)

| Engine | Strengths | Weaknesses | Fit for TheDocTools |
|---|---|---|---|
| Elasticsearch | Mature, ecosystem, k-NN, ILM | License (SSPL/ELv2), cost | Viable but licensing risk |
| OpenSearch | Apache 2.0 fork, k-NN, ILM, ISM, cross-cluster replication | Slightly behind ES on ML features | Recommended primary lexical + vector engine |
| Meilisearch | Great DX, instant search, typo tolerance | Weaker at scale, limited aggregations, weaker security model | Good for developer-facing tool search, secondary |
| Algolia | Best-in-class latency and DX, hosted | Cost at scale, vendor lock-in, data residency limits | Optional accelerator for public/tool search only |
| Typesense | Fast, simple, open source | Smaller ecosystem, limited multi-tenant controls | Not recommended as primary |
| Postgres FTS + pgvector | Zero extra infra, transactional consistency | Weak relevance, weak faceting at scale | Bootstrap and small-tenant fallback; keep pgvector for embeddings adjacent to source data |

Recommendation | Primary: **OpenSearch** multi-cluster (lexical + k-NN vector) behind `OpenSearchAdapter`. Secondary: **pgvector** for domain-adjacent semantic lookups. Optional: Algolia adapter for latency-critical public search. Meilisearch reserved for internal tool search prototypes.

Cluster architecture (OpenSearch):

- Node roles | dedicated master (3), coordinator/ingest (N), data-hot (NVMe), data-warm (SSD), data-cold (object-store searchable snapshots), ML nodes (embeddings, re-rankers).
- Sharding | primary shard size target 20-40 GB; shards = ceil(index_size / 30 GB); overshard avoided.
- Replication | 1 replica minimum in-region, cross-region replication (CCR) for global tenants; RPO 60s, RTO 15m.
- HA | multi-AZ per region, quorum masters, zone-aware allocation.
- Backup | hourly incremental snapshots to object storage; daily consistency check; monthly restore drills.
- Rolling upgrades | blue/green cluster via alias swap; canary shard on new version.
- Capacity | forecast per index via Phase 10 metrics; auto-scaling policies on CPU, JVM heap, indexing latency, search latency.
- Cost | ILM tiering (hot 7d, warm 30d, cold 1y, snapshot 7y); frozen searchable snapshots for compliance.
- DR | active-active for global indexes via CCR; active-passive for tenant-scoped shards.

---

## 5. Filters & Faceted Search Architecture (Tasks 3 & 4)

Filter model:

- Structured filter tree | `{ and: [...], or: [...], not: [...], term, range, geo, exists, script }`.
- Filter catalog per index published in Schema Registry: category, organization, workspace, owner, date, file type, AI model, tool, status, tags, permissions, security labels, custom domain attributes.
- Saved filters and search profiles stored per user and per org, versioned, shareable, exportable.
- Dynamic filters resolved from server-side metadata; UI never authors filter grammar.

Faceted search:

- Facet definitions declared in Schema Registry with type (terms, range, date_histogram, nested, hierarchical), size, min_doc_count, ordering, and multi-select semantics.
- Nested facets supported via nested field mappings; hierarchical facets via path tokenization.
- Aggregations pre-approved to prevent expensive cardinality blow-ups; cardinality guard rails enforced by query planner.

---

## 6. Intelligent Suggestions Framework (Task 5)

Layers:

- Autocomplete | edge n-gram field per index for prefix suggestions with sub-50ms latency.
- Query completion | search-as-you-type field with dedicated completion suggester.
- Related and similar | more-like-this for entities, embedding cosine for semantic similar.
- Trending and popular | rolling window aggregations from Phase 10 query events, filtered by tenant and locale.
- Spelling correction | did-you-mean via term suggester + confusion matrix trained on click logs.
- Synonyms and acronyms | central synonym service (Search Platform owns), per-locale, per-tenant overrides.
- Entity recognition | NER pipeline tags queries (user, org, tool, file, doc) and rewrites into filter+free-text.
- Personalization | user vector, org vector, recent context; fused into ranking via re-ranker.
- Context awareness | current workspace, route, and open document injected as boosts.

All suggestions pass through the security filter builder before results are returned.

---

## 7. Search History & Personalization Blueprint (Task 6)

- Recent searches | per user, capped rolling list, encrypted at rest, TTL configurable per tenant.
- Search history | append-only event stream to Phase 10 (search_events), with user-facing purge API for GDPR.
- Saved searches, favorites, collections | first-class entities with RBAC; shareable to teams via Phase 6 permissions.
- Search sessions | correlation ID groups queries into sessions; supports resume across devices.
- Cross-device sync | server is source of truth; clients fetch via History API.
- Organization history | opt-in shared trending panel per org; never exposes another user's raw queries.
- Privacy controls | per-user toggles (record, share, personalize); enterprise DPO override; retention policy inherited from tenant.

---

## 8. Search Analytics Architecture (Task 7)

Events emitted per search: `search.requested`, `search.responded`, `search.result.clicked`, `search.abandoned`, `search.zero_result`, `suggestion.selected`, `filter.applied`, `facet.selected`.

Metrics (Phase 10 gold marts):

- Volume | QPS by index, tenant, locale.
- Quality | CTR@k, MRR, nDCG (from labeled sets), zero-result rate, abandonment rate, refinement rate.
- Latency | p50/p95/p99 per stage (parse, plan, engine, rerank, merge).
- AI search | vector recall vs lexical, hybrid uplift, re-ranker delta.
- Business | search-to-conversion, search ROI per tool, per marketplace listing.

Executive dashboards | search health, top zero-result queries, top failing filters, relevance regressions, cost per 1k queries.

---

## 9. Index Management Framework (Task 8)

- Index Registry | authoritative catalog of every index: name pattern, engine, schema version, owner team, SLO, retention, security class.
- Index templates | mapping, analyzers, ILM policy, aliases; managed as code, reviewed via PR.
- ILM/ISM | hot -> warm -> cold -> snapshot; policies tied to index class (transactional, activity, audit, analytics).
- Incremental indexing | outbox consumer with idempotent upsert keyed by `(tenant_id, entity_type, entity_id, version)`.
- Full reindex | zero-downtime via `index_v{n}` + alias swap; dual-write during cutover; automated diff validation.
- Event-driven default; batch for backfills; streaming for high-volume domains (activity, notifications).
- Schema evolution | additive-only in place; breaking changes require new version and reindex.
- Alias management | every consumer reads through aliases; direct index names are forbidden.
- Retention | per index class, aligned with Phase 12 compliance and Phase 6 data classification.
- Backup and restore | snapshot policy per cluster; monthly restore rehearsal.
- Validation | count parity, sample diff, relevance regression suite before alias swap.
- Health monitoring | per-index indexing lag, DLQ depth, mapping drift, shard hotspot.

---

## 10. AI Search & Semantic Retrieval Blueprint (Task 9)

- Embeddings | Phase 9 AI Gateway supplies text and multimodal vectors; Search Platform owns the embedding orchestrator that batches, dedupes, versions, and stores vectors alongside the source document (both in OpenSearch k-NN and pgvector for adjacent lookups).
- Vector index | HNSW, cosine, per-tenant filters via pre-filter; halfvec for 3072-dim models.
- Hybrid search | reciprocal rank fusion (RRF) of BM25 and k-NN results; weights tunable per index.
- RAG integration | Search Platform exposes a `retrieve()` contract for Phase 9 agents returning chunks with citations, permissions applied.
- Natural language queries | intent detector routes to structured filter, semantic, or hybrid path.
- Personalized ranking | learned-to-rank (LTR) model consumes user, org, recency, popularity, and semantic similarity signals.
- AI re-ranker | cross-encoder invoked for top-K only, budgeted per query class.
- Knowledge graph | entity linking service resolves mentions to canonical IDs; graph traversals augment recall.
- Citation support | every AI result carries `{ source_id, index, chunk_id, score, permissions_snapshot }`.

Model lifecycle | evaluation harness, offline nDCG gates, shadow traffic, canary, rollback. All governed by Phase 9 model registry.

---

## 11. Search API Standards (Task 10)

- Contracts published as OpenAPI 3.1 and GraphQL SDL through Phase 11 Developer Portal.
- APIs | Search, Suggest, Facets, Filters, History, SavedSearch, Admin (index, alias, reindex), Analytics.
- Versioning | URI-major (`/v1`), additive minor; deprecation policy 12 months.
- SDKs | TypeScript, Python, Go, Java auto-generated.
- Validation | JSON Schema at gateway; query cost estimator rejects expensive requests.
- Errors | RFC 7807 problem+json with `search_error_code` enum (invalid_query, filter_forbidden, index_unavailable, timeout, budget_exceeded).
- Event catalog (domain events on Phase 4 outbox): `search.index.upserted`, `search.index.deleted`, `search.index.reindex.started/completed/failed`, `search.alias.swapped`, `search.model.promoted`, `search.query.slow`, `search.query.forbidden`, `search.dlq.enqueued`.

---

## 12. Monitoring & Observability Blueprint (Task 11)

- Traces | OpenTelemetry spans per stage (parse, authz, plan, engine, rerank, merge, hydrate); W3C traceparent shared with API GW and AI Gateway.
- Metrics | query latency p50/p95/p99, throughput, error rate, cache hit ratio, indexing lag, DLQ depth, shard heap, GC pauses, k-NN recall, re-ranker latency.
- Logs | structured JSON, PII-scrubbed, sampled for full queries, always for slow queries and errors.
- SLOs | Query p95 < 300ms lexical, < 600ms hybrid, < 900ms with re-ranker; indexing lag p95 < 5s.
- Alerting | burn-rate alerts on SLOs; paging to on-call; auto-mitigation for cache warming.
- Executive dashboards | search availability, relevance KPIs, cost, tenant hotspots.

---

## 13. Security & Governance Architecture (Task 12)

- Tenant isolation | mandatory `tenant_id` term filter injected by security filter builder; per-tenant index option for regulated tenants.
- RBAC + ABAC | permissions snapshot from Phase 6 evaluated to a filter DSL and applied to every query.
- Document-level security | ACL field per document; queries constrained to the caller's principal set.
- Field-level security | field masks per role; sensitive fields redacted at hydration.
- Encryption | TLS in transit, AES-256 at rest, per-tenant KMS keys where required.
- Audit | every admin action and every forbidden query logged to Phase 10 audit mart with 7y retention.
- Data classification | Phase 6 labels propagate into index metadata; searchability constrained by classification and jurisdiction.
- Compliance | GDPR (right to erasure via targeted delete + tombstone), SOC 2, ISO 27001, HIPAA-ready posture.
- Data residency | region-pinned indexes, CCR only within compliant regions.
- Retention | per index class, enforced by ILM.
- Query firewall | denylist patterns, cost caps, per-tenant QPS quotas.

---

## 14. Search Performance Optimization Strategy (Task 13)

- Query optimization | pre-parsed query plans cached by shape; expensive clauses (wildcard, regex) rewritten or rejected.
- Caching | request cache, filter cache, shard-level query cache; edge cache for public/anonymous searches only.
- Result caching | short TTL (5-30s) for identical `(tenant, principal_set, query_hash)`; invalidated by index version.
- Index optimization | force-merge on warm; doc_values on all filterable fields; keyword vs text discipline.
- Hot/warm | hot for last 7-30d, warm thereafter.
- Read replicas | search-only replicas per zone; coordinator round-robin.
- Load balancing | adaptive replica selection (ARS) enabled.
- Query routing | tenant-aware routing key to co-locate shards for large tenants.
- Cost optimization | auto-scaling on indexing/search load; nightly compaction; searchable snapshots for cold.
- Capacity forecasting | Phase 10 models predict shard count, storage, and heap 90 days out.

---

## 15. Scalability Strategy

- Horizontal | shard by tenant-aware routing key; time-based indices for streams; per-domain clusters when a domain exceeds cluster budget.
- Read scaling | replicas + coordinator nodes + edge cache; heavy analytical searches routed to warm tier.
- Write scaling | ingest node pool + async enrichers; embedding pipeline decoupled with backpressure.
- Multi-region | active-active for global read; write-home region per tenant to preserve consistency.
- Cell-based deployment | isolate noisy tenants into dedicated cells above defined thresholds.

---

## 16. Disaster Recovery Strategy

- RPO 60s (CCR) / 15m (snapshots); RTO 15m in-region, 60m cross-region.
- Snapshot policy | hourly incremental, daily full, 7-year cold retention for audit indices.
- Restore drills | monthly; full-region failover exercise quarterly.
- Runbooks | cluster split-brain, master loss, mapping corruption, alias mis-swap, DLQ flood.
- Reindex-from-source | every index must be reproducible from source-of-truth via outbox replay within 24h for top-100 indexes.

---

## 17. Enterprise Readiness Assessment

- Architecture completeness | 95 | engine-agnostic adapter, two planes, hybrid retrieval, governance baked in.
- Security | 92 | tenant, RBAC/ABAC, document and field level, KMS, audit.
- Scalability | 90 | multi-cluster, CCR, cell-based path.
- Observability | 90 | OTEL end-to-end, SLOs defined.
- Relevance program | 85 | LTR + re-ranker roadmap, evaluation harness required at launch.
- Governance | 90 | schema registry, index registry, ILM.
- Developer experience | 88 | SDKs, portal, cost estimator.

Overall | **90/100**. Approved.

---

## 18. Performance Assessment

- Lexical p95 300ms, p99 600ms at 5k QPS per cluster.
- Hybrid p95 600ms, p99 1.1s at 1k QPS per cluster.
- Indexing throughput 50k docs/s per hot tier with 8 data nodes; lag p95 < 5s.
- Cache hit ratio target > 60% on filter cache for authenticated navigation.

---

## 19. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Vendor/engine lock-in | Med | High | Adapter interface + contract tests |
| Relevance regression on model swap | High | High | Offline nDCG gates, shadow, canary |
| Noisy tenant hotspot | Med | High | Tenant routing, cell isolation, quotas |
| PII leakage via search | Low | Critical | Field-level security, classification, audit |
| Reindex outage | Med | High | Alias swap, dual-write, validation gates |
| Vector cost explosion | High | Med | Dedupe, quantization, halfvec, TTL |
| Cross-tenant filter bypass | Low | Critical | Mandatory tenant filter enforced in planner + integration tests |

---

## 20. Technical Debt Prevention Strategy

- Adapter interface is the only path to any engine; direct client usage banned in reviews.
- Schema Registry is source of truth; ad-hoc mappings rejected by CI.
- Every index has an owner, SLO, retention, and reindex runbook, or it does not ship.
- Contract tests between domain events and index mappings run in CI.
- Relevance evaluation harness runs nightly; regressions block deploys.

---

## 21. Future Search Roadmap (2026 - 2035)

- 2026 | OpenSearch primary cluster, lexical + k-NN, hybrid RRF, base LTR.
- 2027 | Cross-encoder re-ranker, personalization vectors, NL query intent.
- 2028 | Multi-modal search (image, audio, PDF layout) via Phase 9 embeddings.
- 2029 | Federated search across marketplace partners, signed result provenance.
- 2030 | Agentic retrieval with tool-use and plan-based search.
- 2031-2033 | Knowledge graph fusion, causal ranking, on-device pre-ranking.
- 2034-2035 | Fully adaptive per-user retrieval models with privacy-preserving training.

---

## 22. Top 100 Search Platform Recommendations (condensed)

Architecture (1-15) | adopt adapter pattern, two planes, alias-only reads, per-index owner, schema registry, index registry, mandatory tenant filter, per-tenant routing key, hot/warm/cold ILM, blue/green reindex, dual-write cutover, engine-per-domain option, cell isolation for noisy tenants, contract tests on events, RFC 7807 errors.

Ingestion (16-30) | outbox-driven, idempotent upserts, versioned documents, enrichers as pure functions, DLQ with replay, backpressure, batch backfill jobs, streaming for high-volume, embedding orchestrator, per-model versioning, PII scrubbing pre-index, language detection, canonicalization, dedupe by content hash, retry with jitter.

Query (31-45) | parsed plan cache, cost estimator, query firewall, wildcard/regex guard, mandatory pagination cap, deep-paging via search_after, per-tenant QPS quota, adaptive replica selection, filter cache warmup, request cache TTL, highlight budget, field selection, source filtering, script query denylist, timeouts per stage.

Relevance (46-60) | BM25F baseline, boosts declared in registry, synonyms per locale, spell correction, LTR with offline gates, cross-encoder re-rank top-K, personalization vectors, freshness decay per index class, popularity signal from P10, click model feedback loop, learned facets ordering, negative feedback capture, A/B framework, holdout traffic, monthly relevance review.

Vector/AI (61-70) | HNSW cosine, halfvec for 3072-dim, per-tenant pre-filter, embedding dedupe, quantization option, hybrid RRF, RAG retrieve contract with citations, evaluation harness, model registry integration, budgeted re-ranker.

Security (71-80) | tenant filter injected by planner, ACL field per document, field masks per role, KMS per tenant, TLS everywhere, audit every admin op, denylist bad queries, per-index classification, residency-aware routing, right-to-erasure API.

Observability (81-90) | OTEL spans per stage, SLOs with burn-rate alerts, indexing lag SLO, DLQ depth alerts, cache hit ratio dashboards, slow query log always on, PII-scrubbed structured logs, sampled full logs, executive dashboards, cost per 1k queries.

Operations (91-100) | monthly restore drills, quarterly region failover, capacity forecasts from P10, cost tiering to snapshots, per-index runbooks, admin actions via API only, no manual cluster changes, config as code, chaos tests on shard loss, deprecation policy 12 months.

---

## 23. Go / No-Go Assessment for Phase 15

- Architecture blueprint | complete.
- Engine adapter, indexing plane, query plane, governance, observability, DR | defined.
- Integration with Phases 1-13 | validated (Auth, RBAC, Files, AI, Analytics, API GW, Notifications, Billing).
- Readiness score | 90/100.

Decision | **GO for Phase 15**.
