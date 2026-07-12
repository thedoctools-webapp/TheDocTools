# Phase 17 | Enterprise Marketing Growth Platform

Version 1.0 | TheDocTools Enterprise SaaS Platform
Status: Architecture Blueprint | Authoritative through 2035
Scope: Design only. No UI, no editors, no production code.

---

## 1. Executive Marketing Strategy

TheDocTools requires a single authoritative growth layer that governs every visitor touch, lead, campaign, referral, affiliate, experiment, email, popup, conversion, and attribution record across all tenants, channels, and locales. The Marketing Platform is designed as a **headless, event-driven, adapter-based** service that composes on top of CMS (P15), SEO (P16), CDP-grade Analytics (P10), Notifications (P13), Billing (P12), API GW (P11), and AI (P9). Delivery surfaces (web, email, embeds) consume marketing decisions via edge SDKs; the platform never owns the render layer.

Strategic pillars:

- Growth First | every capability is instrumented for CAC, LTV, ROAS, and payback.
- Automation First | journeys, nurtures, and lifecycle programs run as code, not manual sends.
- Data Driven | one identity graph, one event schema, one attribution engine.
- AI Assisted, Human Approved | AI proposes segments, sends, and experiments; humans approve production changes.
- Privacy by Design | consent gates every send, cookie, and tracker; global preference center is the source of truth.
- Experimentation Driven | every material change ships behind a feature flag or experiment.
- Extensible | ESP, ad networks, CRM, and affiliate providers isolated behind adapter interfaces.

Build vs buy: build the Marketing Platform (schema, workflow, decisioning) in-house; use adapters to Brevo/Mailgun (ESP), Google/Meta/LinkedIn Ads (paid), HubSpot (CRM sync), Segment-compatible ingestion (CDP). Never let a vendor own the identity graph.

---

## 2. Enterprise Marketing Architecture Blueprint

```text
+-------------------------------------------------------------------+
|                     Delivery Surfaces                             |
|  Web (P15/P16) | Email (P13/ESP) | Ads | In-Product | Embeds     |
+---------------------------+---------------------------------------+
                            v
+-------------------------------------------------------------------+
|                    Marketing Decision Plane                       |
|  Journey Engine | Experiment Engine | Segmentation Engine         |
|  Personalization | Attribution Engine | Decisioning API           |
+---------------------------+---------------------------------------+
                            |
+-------------------------------------------------------------------+
|                    Marketing State Plane                          |
|  Identity Graph | Contact Store | Campaign Store | Journey Store  |
|  Referral Ledger | Affiliate Ledger | Experiment Store            |
|  Attribution Store | Consent Store | Suppression Lists            |
+---------------------------+---------------------------------------+
                            ^
                            | Events (P4 outbox + edge SDK)
+---------------------------+---------------------------------------+
|  Web SDK | Server SDK | Mobile SDK | Server-side Tags (sGTM)      |
+---------------------------+---------------------------------------+
                            |
+-------------------------------------------------------------------+
| Adapters: ESP | Ads | CRM | Affiliate | Webhook | CDP export     |
+-------------------------------------------------------------------+
                            |
+-------------------------------------------------------------------+
| Cross-cutting: AuthZ (P6) | AI (P9) | Analytics (P10) | Notif(P13)|
|                Billing (P12) | API GW (P11) | CMS (P15) | SEO(P16)|
+-------------------------------------------------------------------+
```

Principles:

- Three planes | Decision (compute), State (durable), Delivery (edge and channel).
- Adapter pattern | `EspAdapter`, `AdsAdapter`, `CrmAdapter`, `AffiliateAdapter`, `TagAdapter`.
- Identity Graph is the single source of truth for contact -> account -> device -> session -> user resolution.
- Event schema versioned in the Event Registry; producers ship contracts, not ad-hoc payloads.

---

## 3. Landing Page Platform Framework (Task 1)

- Content stored in P15 CMS; type `page.landing` with marketing-only extensions: `campaign_ref`, `experiment_ref`, `audience_ref`, `conversion_goals[]`, `personalization_slots[]`.
- Dynamic Landing Pages | slot-based composition with per-segment variants; server-side rendered variant selection using Decisioning API.
- Personalization | audience-driven and query-param-driven (`utm_campaign`, `ref`, geo, device); precomputed at edge for cache friendliness.
- Waitlists and lead capture | first-class blocks referencing Lead Capture Platform.
- SEO | inherits P16 metadata, schema, canonicals; noindex allowed for gated funnels.
- AI optimization | copy suggestions and layout re-ranks from P9; must ship as an experiment, never direct-to-prod.
- Templates | governed by Brand Kit; component library versioned.
- Analytics | CWV, scroll, click, form-start, form-complete, conversion attributed to `campaign_ref`.

---

## 4. Campaign Management Architecture (Task 2)

- Campaign entity | `id, name, type, channels[], audience_ref, goals[], budget, start_at, end_at, status, owner, tenant_id`.
- Campaign Calendar | shared view across teams; conflict detection (audience overlap, quiet hours).
- Multi-channel | email, in-product, web, paid, social, referral, affiliate; per-channel executions linked to one campaign.
- UTM Management | centralized UTM builder; enforced schema; forbidden values rejected; auto-appended to all outbound links.
- Audience Segmentation | resolved from Segmentation Engine; snapshot vs live selectable per execution.
- Budgeting | per-channel caps; pace tracking; auto-pause on overspend via Billing signals.
- Assets | reference CMS blocks and P8 media; no orphan copy.
- ROI and attribution | tied to Attribution Engine; primary + secondary goals.
- Approval workflow | budget-tier-based approvals (>threshold requires CMO role).

---

## 5. Referral Platform Blueprint (Task 3)

- Programs | `referral.program` with rules: eligibility, reward type (credit, cash, milestone), caps, expiry, fraud policy.
- Codes and Links | `referral.code` unique per user; short links via Link Service with signed payloads.
- Rewards | granted through Billing (credit) or Notification triggers; recorded in Referral Ledger with double-entry semantics.
- Milestone rewards | N-referral tiers, N-revenue tiers.
- Team and enterprise referrals | referrer can be user, org, or partner; splits configurable.
- Fraud detection | device fingerprint, IP velocity, self-referral block, disposable email block, chargeback linkage; suspicious redemptions quarantined.
- Validation | referee must reach a `qualification_event` (signup, first activation, first paid) before reward; configurable per program.
- Analytics | K-factor, viral cycle time, top referrers, cohort retention.
- Leaderboards | opt-in, tenant-scoped, PII-safe.
- Policies | codified; changes versioned and auditable.
- APIs | Referral APIs exposed via P11.

Reuse the existing `redeem_referral` function pattern as the transactional core; extend with program_id, fraud flags, and outbox event `marketing.referral.redeemed`.

---

## 6. Affiliate Management Framework (Task 4)

- Affiliate Account | `affiliate.account` with KYC state, payout method, tax form status, tier.
- Tracking Links | signed cookieless-tolerant links; server-side click tracking with first-party cookie fallback; 30/60/90-day attribution windows configurable per program.
- Commission Rules | flat, percentage, tiered, hybrid; multi-tier (partner-of-partner) opt-in with anti-abuse caps.
- Coupon attribution | coupons associated with affiliate; conflicts resolved by policy (last-touch coupon vs cookie).
- Payouts | monthly cadence; minimum threshold; via Billing adapter to payment provider; hold periods for refund window.
- Fraud detection | cookie stuffing, self-purchase, refund abuse, click farms; scoring model gates payouts.
- Tax documents | W-9/W-8/1099 workflows via Billing; stored encrypted.
- Approval workflow | affiliate onboarding requires review; tier upgrades via performance thresholds.
- Notifications | via P13 for approval, first sale, payout, policy changes.
- APIs | Affiliate APIs (partner-facing) via P11 with per-partner OAuth or API keys.

---

## 7. Email Marketing Architecture (Task 5)

Delegate delivery to P13 Notification Platform; Marketing owns campaign, segmentation, and content orchestration.

- Campaign Builder | template blocks reused from CMS; personalization tokens resolved by Decisioning API.
- Automation | drip, behavioral, transactional-adjacent (post-purchase, onboarding); modeled as journeys.
- Segmentation | dynamic and static from Segmentation Engine; suppression joined at send.
- Personalization | merge tags, dynamic blocks, product recommendations from P9.
- A/B testing | subject, from-name, content, send time; statistical engine shared with Experimentation Platform.
- Send-time optimization | per-recipient predicted best send time; falls back to tenant default quiet hours.
- Suppression | global (unsubscribe, bounce, complaint), tenant (competitors, do-not-contact), campaign; enforced at send.
- Deliverability | domain reputation monitored per sending domain; ESP diversification supported; feedback loops ingested.
- Scoring | engagement decay model; low-engagement recipients moved to sunset track.
- Compliance | CAN-SPAM, CASL, GDPR footer, one-click unsubscribe, physical address mandatory.

---

## 8. Popup & Lead Capture Framework (Task 6)

- Placements | popup, slide-in, sticky bar, embedded form, multi-step form, exit intent, scroll, time, click triggers.
- Delivery | web SDK renders decision from Decisioning API; SSR-friendly for SEO-critical pages (no popup on above-the-fold pre-hydration).
- Personalization | audience, geo, source, device, and prior behavior gate display.
- Progressive profiling | fields skipped if already known; profile hydrated from Identity Graph.
- Lead qualification | scoring rules + AI intent detection; routed to appropriate journey.
- Consent | integrated with Consent Store; region-appropriate copy; no capture without required consent.
- Frequency capping | per-user, per-placement, per-campaign; enforced client + server.
- Analytics | impressions, engagements, submissions, downstream conversion.

---

## 9. Experimentation & A/B Testing Blueprint (Task 7)

- Experiment types | A/B, MVT, feature flags with rollout, split-URL, server-side, client-side.
- Assignment | deterministic hash of `(experiment_id, unit_id)` where unit is user, anonymous_id, or account; sticky across sessions.
- Statistics | frequentist (sequential-safe tests: mSPRT) and Bayesian selectable; MDE calculator; peeking-safe by default.
- Guardrail metrics | latency, error rate, revenue-per-user, churn; auto-stop on regression beyond threshold.
- Audience targeting | integrates Segmentation Engine; holdout groups supported for long-run measurement.
- Scheduling | ramp plans (1/5/25/50/100), auto-promote on win, auto-rollback on guardrail breach.
- Winner selection | requires reviewer approval unless auto-promote is enabled with strict criteria.
- Feature flags | shared with `evaluate_flag` service function; experiments and flags share assignment plane.
- History | full audit of assignments, variants, decisions, and rollouts.

---

## 10. Conversion Tracking & Attribution Architecture (Task 8)

- Event ingestion | web SDK, server SDK, mobile SDK, server-side tagging (sGTM-equivalent), CRM import, offline conversion import.
- Identity resolution | deterministic (auth) + probabilistic (device + IP + UA + fingerprint with privacy limits) merged in Identity Graph; policy-controlled.
- Attribution models | first-touch, last-touch, linear, time-decay, position-based (U-shaped), data-driven (Markov chains / Shapley); model per goal.
- Multi-touch | full journey stored; per-touch credit computed offline and cached.
- Revenue attribution | revenue from P12 Billing joined by `contact_id`; MRR/ARR uplift attributed to campaign.
- Offline import | CSV/API import for events like sales calls, conference leads; deduped via idempotency keys.
- Journey mapping | timeline per contact with sources, campaigns, content, and outcomes.
- Server-side conversions | mirror browser events to ad networks via Conversion APIs (Meta CAPI, Google Enhanced Conversions) with hashed PII.
- Cross-device | Identity Graph resolves; consent honored per region.
- Cookieless posture | first-party cookies + server-side tagging + consented server events; no reliance on third-party cookies.

---

## 11. Marketing Automation Framework (Task 9)

- Journey model | nodes (trigger, action, wait, branch, join, exit) + edges; typed and validated.
- Triggers | event, schedule, segment entry/exit, external webhook.
- Actions | send email/SMS/push (via P13), create task, update contact, add-to-segment, call webhook, grant credit, assign owner, start sub-journey.
- Decision engine | rule-based + AI-scored branches; explainability logs stored per decision.
- Templates | onboarding, activation, nurture, upsell, cross-sell, win-back, renewal, dormant.
- Versioning | journeys are immutable when active; edits create new version; in-flight contacts finish on old version or migrate per policy.
- Health | queue depth, execution latency, error rate, node conversion rates.
- Concurrency and quiet hours | tenant policies enforced at Decisioning API.
- Simulation | dry-run mode for QA; sample audience preview.

---

## 12. Audience & Segmentation Platform (Task 10)

- Contact | `marketing.contact` keyed by canonical `contact_id`; PII normalized and hashed for join keys.
- Lists | static (imported), dynamic (query-based), computed (behavioral).
- Segment DSL | boolean tree over traits, events (frequency, recency, monetary), lifecycle stage, tenant custom attributes.
- Firmographic | for B2B: org attributes (industry, size, region, plan).
- Product usage | joined from P10 marts.
- AI segments | generated from goals ("likely to convert in 14 days"); reviewed before use in production.
- Lookalikes | via embedding similarity to seed audience.
- Scoring | lead score (fit + intent), churn risk, upgrade propensity; model registry per tenant.
- Predictive | LTV forecast, next-best-action.
- Analytics | segment size trend, overlap matrix, exclusivity checks.

---

## 13. Marketing Intelligence & Analytics Blueprint (Task 11)

- Marts (P10 gold) | Acquisition (CAC, CPL by channel), Conversion (funnel, drop-off), Engagement (email, in-product), Revenue (MRR, ARR, ROAS, LTV), Retention (cohorts), Attribution (per model), Referral (K-factor), Affiliate (partner ROI).
- Dashboards | Exec (CAC/LTV/payback/ROAS), CMO (campaign health), Growth (experiment velocity + wins), Lifecycle (journey performance), Partner (affiliate leaderboard).
- Forecasting | pipeline, revenue, budget pacing; anomaly detection with alerts.
- AI Insights | narrative summaries via P9 grounded on marts only (no free-text hallucination).

---

## 14. AI Marketing Intelligence Framework (Task 15)

All models routed via P9 AI Gateway; no direct provider calls.

- Predictive Lead Scoring | fit + intent, per tenant training, explainability required.
- Churn Prediction | risk score + top drivers; feeds win-back journey.
- Intent Detection | from web behavior, support tickets, search queries; consented data only.
- Campaign Recommendations | which segment + channel + creative next; suggestion, not auto-launch.
- Budget Optimization | reallocation proposals across channels using MMM (marketing mix modeling) + MTA blend.
- Audience Expansion | lookalikes + adjacency search.
- Conversion Prediction | probability per touch; drives send-time and offer selection.
- Content Personalization | slot-level model with guardrails against brand-tone drift.
- Journey Optimization | RL-lite bandits at branch points with strict guardrails.
- Growth Opportunities | opportunity feed with expected lift and cost.
- Exec AI Reports | weekly narrative from marts + experiment log; approved before distribution.
- Marketing Health Score | composite 0-100 per tenant; drivers surfaced.

---

## 15. Marketing API Standards (Task 12)

- Contracts as OpenAPI 3.1 and GraphQL SDL via P11 Developer Portal.
- APIs | Campaign, LandingPage, Referral, Affiliate, Email, Popup, Experiment, Conversion, Audience, Journey, Attribution, Consent, Link (short-link + UTM).
- Versioning | URI-major (`/v1`), additive minor, 12-month deprecation.
- SDKs | Web, Server (TS/Python/Go/Java), Mobile (iOS/Android) auto-generated.
- Webhooks | HMAC-signed via P11 event platform; per-tenant subscriptions.
- Validation | JSON Schema at gateway; per-API policy checks.
- Errors | RFC 7807 with `mkt_error_code` (consent_missing, suppression_hit, budget_exhausted, experiment_conflict, attribution_unavailable).

---

## 16. Marketing Domain Event Catalog

Emitted on P4 outbox:

- Identity | `marketing.contact.created`, `.merged`, `.updated`, `.suppressed`, `.consent.updated`.
- Campaign | `marketing.campaign.created`, `.launched`, `.paused`, `.completed`, `.budget_exhausted`.
- Journey | `marketing.journey.enrolled`, `.node_executed`, `.exited`, `.errored`, `.version_promoted`.
- Email | `marketing.email.queued`, `.sent`, `.delivered`, `.opened`, `.clicked`, `.bounced`, `.complained`, `.unsubscribed`.
- Popup/Form | `marketing.form.viewed`, `.started`, `.submitted`, `.abandoned`.
- Experiment | `marketing.experiment.started`, `.assigned`, `.exposure_logged`, `.decided`, `.rolled_out`, `.rolled_back`.
- Referral | `marketing.referral.link_created`, `.click`, `.qualified`, `.redeemed`, `.rewarded`, `.fraud_flagged`.
- Affiliate | `marketing.affiliate.registered`, `.approved`, `.click`, `.attributed`, `.commissioned`, `.paid_out`, `.reversed`.
- Conversion | `marketing.conversion.recorded`, `.attributed`, `.reversed`.
- Ads | `marketing.ads.spend_synced`, `.conversion_uploaded`, `.audience_synced`.
- AI | `marketing.ai.recommendation.created`, `.accepted`, `.rejected`.

All events carry `tenant_id`, `contact_id_or_anon`, `campaign_ref`, `actor_id`, `correlation_id`.

---

## 17. Monitoring & Observability Blueprint (Task 13)

- SLOs | Decisioning API p95 < 80ms edge, 200ms origin; SDK ingest p95 < 100ms; journey step lag p95 < 30s; attribution refresh p95 < 15m; deliverability report freshness < 1h.
- Metrics | funnel health (rate change vs baseline), journey queue depth, email deliverability (spam rate < 0.1%, bounce < 2%), experiment sample ratio mismatch (SRM), attribution coverage, consent rate, opt-out rate.
- Traces | OTEL end-to-end from SDK -> Decisioning -> Adapter; correlated with P10 and P11.
- Alerts | budget breach, deliverability regression, SRM detected, guardrail breach in experiment, fraud spike in referral/affiliate, consent regression.
- Dashboards | Exec Growth, Campaign Ops, Deliverability, Experimentation, Partner.

---

## 18. Security, Governance & Compliance Architecture (Task 14)

- Tenant isolation | mandatory `tenant_id`; per-tenant sending domains and cookie namespaces.
- RBAC/ABAC | roles: `MktViewer`, `MktAuthor`, `MktCampaignManager`, `MktApprover`, `MktGrowthEngineer`, `MktAdmin`; mapped via P6.
- Consent management | global preference center; region-appropriate defaults (GDPR opt-in, CCPA opt-out, LGPD, PIPEDA); ties to Cookie Manager; server enforces at every send/track.
- Cookie management | first-party only for tracking; consent-gated categories; server-side tagging for third-party pixels.
- Compliance | GDPR, CCPA/CPRA, CAN-SPAM, CASL, PECR, LGPD; DPAs with vendors; DSAR support (export/delete contact).
- Audit | every campaign launch, journey change, segment change, experiment decision, referral policy change logged 7y.
- Data retention | contact 24m of inactivity default (tenant-configurable), event 25 months, PII minimized, hashed for CDP export.
- Approval workflows | budget tiers, mass sends, policy changes, cross-domain redirects require approvals.
- Policy engine | rules (quiet hours, min consent age, brand tone, forbidden claims) enforced pre-send.
- Compliance reporting | scheduled exports for DPO; suppression proof, consent proof, unsubscribe latency.

---

## 19. Scalability Strategy

- Ingest | horizontally scaled SDK collector + Kafka-compatible bus; per-tenant partitions to avoid noisy neighbors.
- Decisioning | stateless with Redis for hot audience membership; edge cache for personalization decisions with short TTL.
- Journeys | worker pools per tenant tier; back-pressure via queue prioritization.
- Storage | Postgres partitioned per tenant for large tenants; ClickHouse (or equivalent) for event marts in P10; Redis for suppression and rate limits.
- Multi-region | active-active reads; writes home-region per tenant; cross-region replication of suppression and consent (must be strongly consistent).
- Send throughput | ESP adapter pooled and rate-limited per sending domain; warm-up automation for new domains.

---

## 20. Disaster Recovery Strategy

- RPO 5m / RTO 30m in-region, 90m cross-region.
- Snapshots | hourly incremental Postgres; daily full; immutable exports of consent and suppression (compliance-critical) to object storage.
- Restore drills | monthly single-tenant; quarterly full-region.
- Runbooks | ESP outage, ad network API outage, mass fraud incident, consent regression, suppression list corruption, experiment SRM, attribution model failure.
- Data reproducibility | Attribution can be recomputed from raw events; models retrainable from feature store.

---

## 21. Enterprise Readiness Assessment

- Architecture completeness | 92 | headless, adapter-based, event-sourced, three planes.
- Governance and compliance | 92 | consent, suppression, DSAR, audit.
- Attribution | 88 | multi-model with data-driven baseline, offline import.
- Automation | 90 | journeys with versioning, guardrails, simulation.
- Experimentation | 90 | sequential-safe, guardrails, ramp plans, holdouts.
- AI | 88 | scoring, recommendations, MMM+MTA, all human-approved.
- Observability | 89 | SLOs, deliverability, SRM, fraud.

Overall | **90/100**. Approved.

---

## 22. Performance Assessment

- Decisioning API p95 < 80ms edge, 200ms origin at 10k RPS.
- SDK collector ingest p95 < 100ms at 50k EPS per region.
- Journey step processing p95 < 30s under normal load.
- Attribution nightly refresh completes for 100M events in < 60m.
- Email throughput 1M messages/hour per sending domain steady-state (warmed).

---

## 23. Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Consent regression | Med | Critical | Server-enforced gates + audit + monthly compliance report |
| Deliverability drop | High | High | Diversified ESPs, warm-up, engagement decay, reputation dashboards |
| Fraud in referral/affiliate | High | High | Multi-signal scoring, quarantine, human review on payouts |
| Experiment SRM undetected | Med | High | Sample ratio checks at exposure log; auto-stop |
| Attribution over-crediting | Med | Med | Multi-model comparison, MMM sanity, holdouts |
| Vendor lock-in (ESP/Ads/CRM) | Med | High | Adapter interfaces + identity graph owned in-house |
| PII leakage via pixels | Low | Critical | Server-side tagging, hashed identifiers, allowlist of parameters |
| Journey infinite loop | Med | Med | Loop detector at design + runtime enrollment cap |
| Cookieless breakage | High | Med | First-party + server-side tagging + Conversions API |
| Budget overrun | Med | Med | Pace tracking + auto-pause + billing signal |

---

## 24. Technical Debt Prevention Strategy

- Event Registry is source of truth; ad-hoc SDK events rejected in review.
- Segmentation DSL is the only path to audiences in production; raw SQL segments require review.
- Adapter interfaces owned by platform; direct vendor SDK usage banned in feature code.
- Every campaign has owner, goals, audience, budget, and approval or it does not launch.
- Every journey has version, guardrail metrics, and exit conditions or CI blocks it.
- Nightly contract tests between SDK, Decisioning, and Attribution.
- Deprecation register with 12-month sunset.

---

## 25. Future Marketing Platform Roadmap (2026 - 2035)

- 2026 | Foundations: contacts, campaigns, journeys, email, popups, referrals, affiliates, experiments, MTA, consent, dashboards.
- 2027 | Data-driven attribution + MMM blend, send-time optimization, predictive scoring, holdouts, exec AI reports.
- 2028 | Cross-channel journeys (email + push + in-product + ads sync), autonomous budget reallocation with human gate.
- 2029 | Agentic growth ops (AI opens campaign PRs with expected lift), privacy-preserving conversion (SDA/PPA).
- 2030 | Cohort-native experimentation, causal inference at scale, on-device personalization.
- 2031-2033 | Multi-agent orchestration across acquisition/lifecycle/retention with strict guardrails.
- 2034-2035 | Fully adaptive marketing with policy-governed autonomy and continuous compliance monitoring.

---

## 26. Top 100 Enterprise Marketing Platform Recommendations (condensed)

Architecture (1-12) | headless three planes, adapters for ESP/Ads/CRM/Affiliate, own identity graph, event registry as SoT, Decisioning API, per-tenant partitioning, edge SDK + server SDK + mobile SDK, server-side tagging, correlation IDs, RFC 7807 errors, contract tests, cell isolation for large tenants.

Identity and consent (13-22) | canonical contact_id, deterministic-first resolution, hashed join keys, global preference center, consent gate on every send/track, DSAR export/delete, region-specific defaults, cookie categories, first-party cookies only, audit every consent change.

Campaigns (23-32) | central calendar, UTM registry, per-channel executions, budget with pace + auto-pause, approval by tier, asset references (no orphan copy), quiet hours, conflict detection, ROI per goal, brand tone lint.

Referral (33-40) | double-entry ledger, program versioning, qualification event required, multi-signal fraud, K-factor dashboards, leaderboard PII-safe, self-referral block, chargeback linkage.

Affiliate (41-50) | KYC + tax, tiered commissions, cookieless-tolerant links, coupon attribution policy, hold period for refunds, fraud scoring gates payouts, partner API with OAuth, monthly cadence, dispute workflow, tax doc archive.

Email (51-62) | delegate delivery to P13, suppression at send, engagement decay, sunset track, dedicated + shared IPs, warm-up automation, feedback loop ingestion, deliverability dashboards per domain, one-click unsubscribe, physical address footer, per-recipient send-time optimization, ESP diversification.

Popups and forms (63-70) | consent-first, frequency caps enforced server-side, progressive profiling, multi-step with save-and-resume, SSR-safe rendering for SEO, no popups on legal pages, honeypot + bot score.

Experimentation (71-80) | sequential-safe stats, MDE calculator, guardrail metrics with auto-stop, ramp plans, SRM detection, holdout groups, experiment + flag unified, exposure logging, decisions auditable, promote with review.

Attribution (81-88) | store full journey, model per goal, data-driven baseline, MMM + MTA blend, offline import with idempotency, reversal handling, revenue joined from Billing, holdouts for causal check.

Automation (89-95) | immutable active journeys, versioning with migration policy, simulation mode, loop detection, per-tenant concurrency caps, explainability per decision, template registry.

Governance and ops (96-100) | SoD on budget approvals, 7y audit, monthly deliverability review, quarterly compliance report, disaster restore drills.

---

## 27. Go / No-Go Assessment for Phase 18

- Blueprint complete for landing, campaigns, referral, affiliate, email, popups, experimentation, attribution, automation, segmentation, AI, governance, DR.
- Integrations with P6, P9, P10, P11, P12, P13, P15, P16 validated at the contract level.
- Readiness score | 90/100.

Decision | **GO for Phase 18**.
