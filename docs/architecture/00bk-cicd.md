# CI/CD Platform Architecture

Owner: Principal DevOps / Release Engineering
Audience: DevOps, Platform Engineering, SRE, Security, Senior Engineering
Horizon: 2026 → 2030
Stack of record: GitHub + GitHub Actions (CI/CD control plane) | Vercel (frontend delivery) | Lovable Cloud / Supabase (backend, migrations, Edge Functions) | Docker + Kubernetes + Terraform (future infra) | Redis, Kafka, Prometheus, Grafana (future eventing & observability)

The CI/CD platform is the automated software supply chain for DocTools. It converts a commit into a signed, tested, scanned, deployed, and observed release with zero manual steps on the golden path, and full rollback safety on the red path.

---

## 1. CI/CD Platform Overview

**Purpose.** Provide a single, opinionated, policy-enforced delivery pipeline that takes source code from `git push` to a verified production release across every runtime target (Vercel edge, Supabase Edge Functions, Postgres migrations, future Docker/Kubernetes services), with zero-downtime, auditable, and reversible outcomes.

**Business goals.**
- Ship changes to production multiple times per day with confidence.
- Reduce mean time to recovery (MTTR) below 15 minutes via automated rollback.
- Enforce SOC 2 / ISO 27001 / GDPR / PCI controls in the pipeline, not in review meetings.
- Enable hundreds of engineers to deploy without central bottlenecks.

**Technical goals.**
- Fully declarative pipelines defined as code, versioned with the app.
- Deterministic, cacheable, reproducible builds.
- Ephemeral preview environments for every pull request.
- GitOps as the single source of truth for infrastructure and Kubernetes state.
- Continuous, gated DevSecOps checks on every commit.
- Progressive delivery (canary/blue-green) with automated health-based rollback.

**Responsibilities.**
- Source integration, code quality, testing, security scanning.
- Build, sign, and publish artifacts (bundles, container images, migrations, schemas).
- Provision infrastructure via Terraform and reconcile Kubernetes via Argo CD.
- Deploy to preview, staging, production; verify health; roll back on regression.
- Emit events, metrics, logs, and audit records to the platform observability stack.

**Module boundaries.**
- **Owns:** pipelines, runners, artifact registries, deployment orchestration, release metadata, environment configuration, secret injection at build/deploy time.
- **Does NOT own:** runtime traffic routing (owned by Vercel/K8s ingress), application feature flags at request time (owned by `Settings & Feature Flags`), runtime observability (owned by `Observability`), business audit trail (owned by `Audit Logs`). CI/CD emits events into these systems but does not implement them.

**Integration strategy.** GitHub is the source of truth for code, PRs, environments, and OIDC identity. GitHub Actions is the execution plane. Reusable workflows and composite actions live in a central `.github/` library, consumed by every service repo. Deployments authenticate to cloud targets via short-lived OIDC tokens; no long-lived cloud credentials are stored in CI.

---

## 2. CI/CD Domain Model

| Entity | Responsibility |
|---|---|
| **Repository** | Boundary for source code, CODEOWNERS, branch protection, and the pipeline definitions that apply to it. |
| **Branch** | Named ref with a protection policy (required checks, review count, linear history, signed commits). |
| **Commit** | Immutable, SHA-addressed change; the atomic unit that flows through the pipeline. Must be GPG/Sigstore signed on protected branches. |
| **Pull Request** | Proposed merge; carries required checks, review approvals, preview environment, and merge queue eligibility. |
| **Pipeline** | Ordered graph of stages triggered by an event (push, PR, tag, schedule, manual). One pipeline = one delivery attempt. |
| **Workflow** | GitHub Actions YAML file that defines a pipeline or reusable slice of one. |
| **Pipeline Stage** | Logical grouping of jobs (Verify, Build, Test, Scan, Package, Deploy, Verify-Deploy). |
| **Job** | Unit of scheduling; runs on a runner in an isolated environment. |
| **Runner** | Execution host: GitHub-hosted for public/light work, self-hosted (ephemeral, in Kubernetes via ARC) for privileged or heavy workloads. |
| **Artifact** | Signed, versioned build output: JS bundle, container image, migration SQL bundle, Terraform plan, Helm chart, SBOM. |
| **Release** | Immutable, tagged set of artifacts (`v2027.03.14-abc123`) with changelog, provenance, and target environments. |
| **Environment** | Named deploy target (dev, qa, staging, prod, preview-*), with its own secrets, approvers, and protection rules. |
| **Deployment** | A recorded attempt to move a Release into an Environment. Has status, verifier results, and rollback link. |
| **Rollback** | Reverse deployment referencing a prior known-good Release; itself a first-class Deployment. |
| **Approval** | Explicit human gate on protected environments; recorded with actor, timestamp, and justification. |
| **Secret** | Encrypted value scoped to a repo, environment, or organization; injected only at job runtime, never persisted in logs or artifacts. |
| **Audit Record** | Immutable event forwarded to the `Audit Logs` platform for every pipeline, approval, deploy, secret access, or rollback. |

---

## 3. Pipeline Architecture

Nine pipeline archetypes, each an instantiation of the reusable stage library.

- **Continuous Integration** — runs on every push/PR: install, lint, typecheck, unit tests, secret scan, SAST, dependency scan, build. Blocks merge.
- **Continuous Delivery** — on merge to `main`: full CI + package + push artifacts + auto-deploy to staging + smoke tests. Prod gated by approval or auto-promotion policy.
- **Continuous Deployment** — same as CD but with auto-promotion to production behind health gates and canary; used for low-risk services.
- **Release Pipeline** — triggered by a semver tag; produces signed release bundle, SBOM, provenance attestation, changelog, GitHub Release, and coordinates multi-service rollout.
- **Infrastructure Pipeline** — Terraform `fmt → validate → plan → policy check (OPA/Conftest) → human approval → apply`. State stored in remote backend with locking.
- **Security Pipeline** — nightly and on-demand: deep SCA, container scan, DAST against staging, license audit, secret scan across full history, IaC scan.
- **Database Migration Pipeline** — schema diff, forward/backward compatibility check, dry-run on ephemeral Postgres clone, staged apply (staging → prod) with automatic lock-timeout guard.
- **Hotfix Pipeline** — expedited path from a `hotfix/*` branch cut off a release tag; runs full security + tests but skips non-blocking checks, requires two approvals, auto-cherry-picks back to `main`.
- **Rollback Pipeline** — one-click or automated: redeploys prior Release manifest, runs migration down-plan if compatible, notifies on-call, opens incident.

---

## 4. Pipeline Stages

Every pipeline is composed from this canonical stage library. Stages fail fast; downstream stages skip on failure.

1. **Source Checkout** — sparse checkout, submodule init, restore Git LFS, commit signature verification.
2. **Dependency Installation** — deterministic install (`bun install --frozen-lockfile`); restore cache keyed on lockfile hash.
3. **Static Code Analysis** — `tsgo` typecheck, cyclomatic complexity, dead-code detection.
4. **Formatting** — `prettier --check`; fail on drift, never auto-commit in CI.
5. **Linting** — ESLint with security rules; blocking on error, advisory on warn.
6. **Unit Testing** — vitest with coverage; publish coverage report; enforce threshold gate.
7. **Integration Testing** — spin up ephemeral Postgres + Supabase local stack; run edge function tests + API contract tests.
8. **Security Scanning** — SAST (CodeQL), SCA (Dependabot / OSV-Scanner), secret scan (Gitleaks), IaC scan (tfsec, Checkov), license compliance (FOSSA-equivalent).
9. **Container Build** — multi-stage Docker build, BuildKit cache, produce OCI image + SBOM (Syft).
10. **Artifact Generation** — bundle app, sign (Cosign keyless via OIDC), attach SLSA provenance, push to registry.
11. **Deployment** — target-specific: Vercel deploy, Supabase migration + edge function deploy, Argo CD sync for K8s.
12. **Smoke Testing** — post-deploy synthetic checks against public endpoints; auth flow, critical tool render, health route.
13. **Health Verification** — Prometheus SLO probes (error rate, p95 latency) evaluated over a rolling window; feeds progressive delivery controller.
14. **Monitoring** — annotate Grafana with release marker, emit `deployment.completed` event.
15. **Rollback** — automated on health failure; manual via `workflow_dispatch`; both re-enter the stage graph from `Deployment`.

---

## 5. Build & Artifact Management

- **Versioning.** SemVer for releases; every artifact tagged `{semver}-{gitsha}-{buildnumber}` for traceability.
- **Storage.** Container images in GitHub Container Registry (GHCR) with immutable tags and content-addressable digests. Non-container artifacts (Terraform plans, SBOMs, release bundles) in a hardened S3-compatible bucket with object lock.
- **Container images.** OCI-compliant, distroless base, multi-arch (`linux/amd64`, `linux/arm64`), reproducible builds using pinned base image digests.
- **Package registry.** GHCR for internal npm scopes if published; public packages via npm with provenance (`npm publish --provenance`).
- **Build caching.** Layered cache: BuildKit registry cache for Docker, Actions cache for `node_modules` / build outputs, Turborepo remote cache (future) for monorepo tasks. Cache keys include lockfile hash + toolchain version.
- **Checksum validation.** SHA-256 for every artifact recorded in the Release manifest; verified before deployment.
- **Artifact signing.** Cosign keyless signing via GitHub OIDC. Rekor transparency log entry mandatory. Kubernetes admission controller (Kyverno/Sigstore policy-controller) rejects unsigned images.
- **Retention.** Prod artifacts: 2 years. Staging: 90 days. Preview: 14 days. Enforced by lifecycle policy; retention overrides require security approval.

---

## 6. Environment Management

| Environment | Purpose | Data | Approval | Auto-deploy |
|---|---|---|---|---|
| **dev** | Local + shared sandbox | Synthetic | None | On push to feature branches |
| **preview-*** | Per-PR ephemeral | Snapshot of anonymized staging | None | On PR open/update |
| **testing** | Automated integration + contract tests | Ephemeral, seeded | None | On merge |
| **qa** | Manual QA + UAT | Refreshed weekly from prod (masked) | QA lead | On tag |
| **staging** | Production mirror; final rehearsal | Prod-shape masked | None | On merge to main |
| **production** | Live customer traffic | Real | Release manager | On approval or canary auto-promote |
| **DR** | Disaster recovery in secondary region | Continuous replication | SRE on-call | Automated failover playbook |

Preview environments are fully ephemeral: created on PR open, torn down on PR close/merge. Each has its own Vercel deployment URL, isolated Supabase branch (using Supabase Branching), and unique subdomain.

---

## 7. DevSecOps

Security gates are pipeline-enforced, not advisory.

- **Dependency scanning.** OSV-Scanner + Dependabot; critical CVEs block merge; auto-PRs for patch updates.
- **Secret scanning.** GitHub secret scanning + Gitleaks on full history for new branches; push protection enabled org-wide.
- **SAST.** CodeQL on every PR; custom queries for project-specific patterns (unsafe SQL string concat, missing RLS check).
- **DAST.** OWASP ZAP baseline scan against staging nightly; full active scan weekly.
- **Container scanning.** Trivy on every image build; blocks on high/critical fixable vulns.
- **License compliance.** SPDX-based allow/deny list enforced by CI; copyleft usage requires legal review.
- **Policy enforcement.** OPA/Conftest against Terraform plans, Kubernetes manifests, and workflow YAML (e.g., "no `pull_request_target` without allow-list", "no long-lived cloud keys").
- **Supply chain.** SLSA Level 3 target: signed provenance, isolated builders, non-falsifiable metadata. SBOM (CycloneDX + SPDX) attached to every release. Dependency confusion prevented via scoped registries and lockfile integrity.

---

## 8. Relationships

- **GitHub** — code, PRs, environments, OIDC identity provider, artifact registry (GHCR), release metadata.
- **Docker** — image format for all containerized services; base images pinned by digest.
- **Kubernetes** — target runtime for future backend workers; deployed via Argo CD from a dedicated `infra-live` GitOps repo.
- **API Platform** — publishes OpenAPI spec as a build artifact; SDK generation pipeline consumes it downstream.
- **Monitoring** — CI emits deployment markers, build metrics, and SLO probe results to Prometheus/Grafana.
- **Notifications** — pipeline events fan out to Slack (channel routing by service), PagerDuty (on failed prod deploy), and in-app notifications for release managers.
- **Audit Logs** — every approval, secret access, deployment, and rollback is streamed as an immutable audit record.
- **Analytics** — DORA metrics (deployment frequency, lead time, change failure rate, MTTR) computed nightly from pipeline data.
- **Administration** — admin UI surfaces release status, rollback controls, and environment health.
- **Future AI Platform** — pipeline events feed the AI code review agent (PR risk scoring, test-gap suggestion, rollback prediction).

---

## 9. Deployment Strategies

- **Blue-Green.** Two identical prod stacks; router flips traffic on green health; keep blue for 1 hour as instant rollback target. Used for stateful backend services.
- **Rolling.** Kubernetes default for stateless workers; maxSurge=25%, maxUnavailable=0.
- **Canary.** Progressive traffic shift (1% → 5% → 25% → 50% → 100%) governed by Argo Rollouts + Prometheus analysis templates. Used for user-facing services.
- **Feature Flags.** Delivered via `Settings & Feature Flags` module for dark launches, kill switches, gradual rollout decoupled from deploy.
- **Zero downtime.** Enforced by design: expand-migrate-contract DB schema pattern, backward-compatible API contracts, graceful shutdown with connection draining.
- **Automatic rollback.** On SLO breach (error rate, p95 latency, saturation) during canary window; controller reverses traffic and marks the Release quarantined.
- **Health-based rollback.** Prometheus AnalysisTemplate + synthetic probes are the sole authority; no human gate for rollback triggered inside the canary window.
- **Progressive delivery.** Combined canary + feature flag + shadow traffic for the highest-risk changes.

---

## 10. Folder Structure

```text
.github/
  workflows/          Pipeline definitions consumed by GitHub Actions
    ci.yml            Per-PR CI: lint, test, scan, build
    cd-staging.yml    Merge-to-main → staging deploy
    cd-prod.yml       Tag → production release with approval + canary
    infra-plan.yml    Terraform plan on infra PRs
    infra-apply.yml   Terraform apply on infra merge
    security-nightly.yml   Deep SCA/DAST/secret scan
    preview.yml       Ephemeral preview env lifecycle
    release.yml       Tag → signed release, SBOM, changelog
  actions/            Composite actions reused across workflows (setup-bun, cosign-sign, deploy-vercel, notify-slack)
pipelines/            Higher-order pipeline definitions and templates (reusable workflows via `workflow_call`)
scripts/              Shell/TypeScript scripts invoked by pipelines; kept small, unit-tested
deploy/               Deployment manifests and per-target config
  vercel/             vercel.json, project config
  supabase/           config.toml, migration bundling scripts, edge function manifests
docker/               Dockerfiles, .dockerignore, base image definitions, buildx bake files
kubernetes/           Helm charts, Kustomize overlays, Argo CD Application manifests
terraform/            IaC modules and per-environment root modules; remote state config
  modules/            Reusable modules (network, cluster, database)
  envs/               dev, staging, prod root modules
security/             OPA/Conftest policies, Trivy config, Gitleaks rules, SLSA provenance templates
artifacts/            Manifest schemas, release metadata templates, SBOM configuration
monitoring/           Grafana dashboards-as-code, Prometheus alert rules for pipeline health
testing/              Cross-cutting test harnesses: contract tests, k6 load tests, chaos experiments
documentation/        Runbooks, ADRs for release engineering decisions, on-call playbooks
shared/               Shared config: renovate.json, .editorconfig, lint configs consumed by pipelines
```

Every directory is version-controlled; nothing about the pipeline lives outside Git.

---

## 11. Validation Rules

- **Commits.** Conventional Commits format; signed (GPG or Sigstore gitsign); linear history on `main`.
- **Pull Requests.** CODEOWNERS approval on touched paths; all required checks green; PR description references issue ID; no merge conflicts; passes merge queue.
- **Builds.** Reproducible (byte-identical on rebuild); pass all quality gates; produce SBOM.
- **Artifacts.** Signed, checksum-verified, provenance-attested, size within budget, no known critical vulns.
- **Deployments.** Target environment matches artifact promotion path (no dev → prod skips); required approvals present; health probes pass.
- **Environment variables.** Declared in a versioned schema; unknown vars rejected; secret vars never logged.
- **Secrets.** Referenced by name only; rotation age enforced; access audited; never in artifacts or logs (verified by post-build scan).
- **Release tags.** Immutable, SemVer, signed; must reference a green pipeline; changelog required.

---

## 12. Security

- **RBAC.** GitHub Teams mapped to permissions via CODEOWNERS + environment reviewers. Least privilege: developers cannot approve their own prod deploys.
- **Protected branches.** `main` and `release/*`: linear history, signed commits, required checks, required reviews, no force push, no direct push, merge queue required.
- **Environment protection.** Prod environment requires reviewer from release-manager team, wait timer (5 min) for cancellation, restricted to `main` and release tags.
- **Secret management.** GitHub Environments secrets (scoped), rotated on schedule. Long-lived cloud credentials forbidden; use OIDC federation to cloud IAM. Runtime secrets managed via Lovable Cloud / Supabase secrets, not CI.
- **OIDC authentication.** GitHub OIDC → AWS/GCP/Vercel/Supabase via short-lived tokens. Trust policies scoped to specific repo + branch + workflow.
- **Artifact signing.** Cosign keyless; verified at deploy time by Kyverno admission policy; unsigned images rejected.
- **Audit logging.** Every pipeline event streamed to the Audit Logs platform with actor, resource, decision, and evidence.
- **OWASP & DevSecOps.** OWASP Top 10 + OWASP CI/CD Top 10 controls mapped to concrete gates; annual pentest of the pipeline itself; SLSA Level 3 target, Level 4 aspirational.

---

## 13. Performance

- **Parallel jobs.** Matrix strategy for test shards, lint targets, and multi-arch builds. Independent stages fan out; dependent stages join on `needs`.
- **Pipeline caching.** Actions cache for `~/.bun`, `node_modules`, Vite build outputs, TypeScript incremental info.
- **Dependency caching.** Lockfile-keyed; monthly cache eviction; separate cache per architecture.
- **Artifact optimization.** Tree-shaking, code splitting, image compression, gzip+brotli precompression in build.
- **Incremental builds.** Turborepo/Nx-style task graph with content-addressable outputs; rebuild only affected packages.
- **Distributed runners.** GitHub-hosted for bursty PR load; self-hosted Actions Runner Controller (ARC) on Kubernetes for heavy/privileged jobs with auto-scaling by queue depth.
- **Resource optimization.** Right-sized runners per job class; spot instances for non-critical work; job-level timeouts to prevent zombie consumption.
- **Workflow optimization.** `paths` filters skip irrelevant workflows; `concurrency` groups cancel superseded runs; shallow clones by default; sparse checkout for monorepo.

Targets: PR CI ≤ 8 min p95; merge-to-staging ≤ 12 min p95; tag-to-prod (canary complete) ≤ 45 min p95.

---

## 14. Monitoring

DORA + pipeline health metrics, exported to Prometheus, visualized in Grafana, alerted via Alertmanager → PagerDuty.

- **Pipeline success rate** — per workflow, 24h/7d/30d windows; alert on <95% weekly.
- **Deployment frequency** — deployments per day per service (DORA).
- **Lead time for changes** — commit → prod time (DORA).
- **Build duration** — p50/p95/p99 per workflow; regression alert.
- **Change failure rate** — % of deployments requiring rollback (DORA).
- **Rollback rate** — count and MTTR per service.
- **Runner health** — queue depth, utilization, failure rate; auto-scale trigger.
- **Deployment health** — post-deploy error rate, latency, saturation; feeds automated rollback decisions.

---

## 15. Logging

Structured JSON logs, correlation IDs propagated through the entire pipeline.

- **Pipeline logs** — GitHub Actions logs, exported nightly to long-term storage (S3, 2-year retention).
- **Deployment logs** — target-specific (Vercel, Supabase, K8s) captured and correlated by deployment ID.
- **Build logs** — full compiler/tool output; retained 90 days searchable, 2 years archived.
- **Security logs** — scanner findings, policy decisions; retained 2 years, indexed for compliance evidence.
- **Runner logs** — infrastructure logs from self-hosted runners; retained 30 days.
- **Approval logs** — actor, timestamp, justification; immutable, 7-year retention.
- **Audit logs** — streamed to the Audit Logs platform (hash-chained, tamper-evident).
- **Release logs** — full release manifest, provenance, changelog; permanent retention.

---

## 16. Event-Driven Operations

Every pipeline emits CloudEvents to Kafka (future) / GitHub webhook fanout (today). Consumers subscribe declaratively.

| Event | Primary Consumers |
|---|---|
| `commit.pushed` | CI pipeline trigger, security scanner, mirror to backup |
| `pullrequest.created` | CI pipeline, preview env provisioner, reviewer assignment bot, AI risk scorer |
| `pipeline.started` | Notification service (Slack), analytics ingestion |
| `pipeline.completed` | Notification service, DORA metrics aggregator, PR status updater |
| `deployment.started` | Grafana annotation, incident channel notifier, feature-flag freeze check |
| `deployment.completed` | Smoke test runner, health verifier, release notes publisher |
| `rollback.triggered` | PagerDuty incident create, post-mortem template creator, exec dashboard |
| `security.scan.failed` | Security team channel, ticket auto-create, PR block |
| `release.published` | Customer changelog publisher, docs site rebuild, SDK generation pipeline |

Consumers are decoupled: adding a new consumer never modifies the pipeline.

---

## 17. Testing Strategy

- **Pipeline tests** — every reusable workflow/action has unit tests via `act` or dedicated test workflows.
- **Workflow tests** — dry-run mode on infra pipelines validates plans without applying.
- **Integration tests** — spun up per-PR against ephemeral stacks; cover auth, RLS, edge functions, storage.
- **Security tests** — SAST/DAST/SCA gates + adversarial test suite (injection, authz bypass).
- **Performance tests** — k6 load tests on staging nightly; regression gate on p95 latency and throughput.
- **Chaos engineering** — LitmusChaos / custom experiments in staging: pod kill, network partition, DB failover; verifies rollback playbooks.
- **Infrastructure tests** — Terratest / OPA conftest on Terraform; kube-linter on manifests.
- **Regression tests** — full E2E (Playwright) on critical journeys pre-prod; visual regression on key pages.

---

## 18. Scalability

- **Thousands of developers.** Merge queue prevents integration storms; per-branch concurrency groups cap parallel runs; per-team quotas on self-hosted runners.
- **Millions of builds.** Aggressive caching, incremental builds, right-sized matrices; cost governance dashboards per team.
- **Enterprise customers.** Isolated build tenancy per customer where required (dedicated runner pool, signed customer-specific artifacts).
- **Multi-repository management.** Central `.github` org-level repo distributes reusable workflows/actions; Renovate keeps pins fresh across all repos.
- **Global runners.** Regional self-hosted runner pools (US, EU, APAC) via ARC; jobs scheduled by region label to satisfy data residency.
- **Horizontal scaling.** ARC auto-scales runner pods by queue depth; runners are ephemeral (one job, then destroy).
- **Hybrid cloud.** Terraform + Crossplane abstract cloud provider; the same pipeline deploys to AWS, GCP, or on-prem K8s clusters.
- **GitOps workflows.** Argo CD reconciles cluster state from `infra-live` repo; drift auto-corrected; no `kubectl apply` from CI.

---

## 19. Common Anti-Patterns

| Anti-Pattern | Consequence | Avoidance |
|---|---|---|
| **Manual deployments** | Non-reproducible, unaudited, error-prone | All deploys via pipeline; production access via break-glass only, audited |
| **Long-lived branches** | Merge hell, stale reviews, integration risk | Trunk-based development; feature flags decouple deploy from release |
| **No automated testing** | Regressions escape to prod | Coverage gate + required checks on protected branches |
| **Weak secret management** | Credential leak, breach | OIDC federation, no long-lived keys, scoped secrets, mandatory rotation, push protection |
| **Ignoring security scans** | Vulnerabilities in prod | Critical findings block merge; exceptions require security team approval + expiry |
| **Large pipelines** | Slow feedback, low iteration | Decompose into parallel stages; skip unaffected work via path filters |
| **No rollback strategy** | Long MTTR on incidents | Every deploy has a documented rollback; automated for canary-based deploys |
| **Poor environment isolation** | Prod contamination from lower envs | Separate cloud accounts / K8s clusters per env; distinct secret stores; network segmentation |

---

## 20. Enterprise Best Practices

- **CI/CD architecture.** Reusable workflows over copy-paste; pipelines-as-code; one canonical stage library.
- **Release engineering.** Trunk-based development + short-lived branches + feature flags + progressive delivery.
- **DevSecOps.** Shift left: scans in PR; shift right: runtime protection and continuous verification.
- **GitOps.** Git is the source of truth for both application config and infrastructure; controllers reconcile.
- **Infrastructure.** IaC everywhere; no click-ops; state locked and versioned; policy-as-code gates every change.
- **Performance.** Cache aggressively, parallelize ruthlessly, cancel superseded runs, monitor pipeline latency as an SLO.
- **Security.** Zero Trust for the pipeline itself; treat CI as a production system with the same rigor.
- **Scalability.** Ephemeral runners, per-tenant isolation, regional pools, quota governance.
- **Operational excellence.** DORA metrics as first-class KPIs; blameless post-mortems for every rollback; monthly game days.

---

## 21. Implementation Roadmap

### Phase 1 - Foundation (Weeks 1-4)
- **Objectives.** Baseline CI on every PR; branch protection; secret hygiene.
- **Deliverables.** `.github/workflows/ci.yml`, CODEOWNERS, protected `main`, Gitleaks + Dependabot + CodeQL enabled, Conventional Commits + PR template.
- **Dependencies.** GitHub org policies, repo structure.
- **Priority.** P0. **Complexity.** Low.
- **Validation.** 100% of PRs run CI; zero direct pushes to `main`; secret scan blocks pushes.

### Phase 2 - Continuous Delivery to Staging (Weeks 5-8)
- **Objectives.** Automatic staging deploy on merge; preview env per PR.
- **Deliverables.** `cd-staging.yml`, `preview.yml`, Supabase Branching wired, Vercel preview integration, smoke test suite.
- **Dependencies.** Phase 1.
- **Priority.** P0. **Complexity.** Medium.
- **Validation.** Merge → staging deploy < 12 min p95; every PR has working preview URL.

### Phase 3 - Production Delivery with Approvals (Weeks 9-12)
- **Objectives.** Tag-based prod release with approval gate and rollback.
- **Deliverables.** `cd-prod.yml`, `release.yml`, protected `production` environment, signed releases, changelog automation, one-click rollback workflow.
- **Dependencies.** Phase 2.
- **Priority.** P0. **Complexity.** Medium.
- **Validation.** Tag → prod in ≤ 45 min p95; rollback verified in game day.

### Phase 4 - DevSecOps Hardening (Weeks 13-16)
- **Objectives.** SLSA Level 3, signed artifacts, policy-as-code.
- **Deliverables.** Cosign keyless signing, SBOM generation, OPA policies for workflows and Terraform, DAST on staging, license scanner.
- **Dependencies.** Phase 3.
- **Priority.** P1. **Complexity.** Medium.
- **Validation.** All artifacts signed and Rekor-logged; unsigned artifacts rejected at deploy; SLSA provenance verifiable.

### Phase 5 - Infrastructure as Code (Weeks 17-22)
- **Objectives.** All infrastructure in Terraform; GitOps for Kubernetes.
- **Deliverables.** Terraform modules for cloud + Supabase, `infra-plan.yml` / `infra-apply.yml`, Argo CD bootstrapped, `infra-live` repo.
- **Dependencies.** Phase 3.
- **Priority.** P1. **Complexity.** High.
- **Validation.** No manual infra changes for 30 consecutive days; drift detection green.

### Phase 6 - Progressive Delivery (Weeks 23-28)
- **Objectives.** Canary + automated rollback on SLO breach.
- **Deliverables.** Argo Rollouts, Prometheus AnalysisTemplates, feature flag integration, health-based rollback controller.
- **Dependencies.** Phase 5.
- **Priority.** P1. **Complexity.** High.
- **Validation.** Canary catches an injected regression in staging game day; MTTR ≤ 15 min.

### Phase 7 - Scale & Global Runners (Weeks 29-34)
- **Objectives.** Self-hosted regional runner pools; cost governance.
- **Deliverables.** ARC on K8s, regional pools (US/EU/APAC), per-team quotas, cost dashboards.
- **Dependencies.** Phase 5.
- **Priority.** P2. **Complexity.** Medium.
- **Validation.** Runner p95 queue time ≤ 30s; per-team monthly cost report accurate to ±5%.

### Phase 8 - Autonomous Delivery (Weeks 35-52)
- **Objectives.** AI-assisted review, predictive rollback, self-healing pipelines.
- **Deliverables.** AI PR risk scoring, flaky-test auto-quarantine, automatic dependency PR merging on green + policy match, incident-to-postmortem automation.
- **Dependencies.** Phases 4, 6.
- **Priority.** P2. **Complexity.** High.
- **Validation.** ≥ 30% of low-risk dependency PRs auto-merged; predicted rollback precision ≥ 80%.

---

## 22. Future Readiness

- **AI-assisted code review.** LLM-based reviewer on every PR: summarizes diff, flags risky patterns, suggests missing tests, scores blast radius.
- **AI-powered deployment optimization.** Model learns historical deploy telemetry to predict optimal canary schedule and rollback probability.
- **GitOps automation.** Argo CD ApplicationSets generate environments dynamically; PR-driven infra changes with automated policy checks.
- **Self-healing pipelines.** Flaky test detector auto-quarantines; transient-failure classifier auto-retries; infrastructure drift auto-remediates.
- **Multi-cloud deployments.** Crossplane compositions abstract provider; the same pipeline targets AWS, GCP, Azure, or on-prem.
- **Kubernetes-native delivery.** Full Argo CD + Argo Rollouts + Argo Events + Argo Workflows stack; pipelines run as CRDs when it suits the workload.
- **Progressive delivery automation.** Fully automated canary with ML-driven analysis; human approval only for regulated environments.
- **Infrastructure drift detection.** Continuous reconciliation loop with alerting; drift becomes an incident, not a discovery months later.
- **Automated compliance validation.** Evidence for SOC 2 / ISO 27001 / PCI collected continuously from pipeline events; auditors query the audit log, not humans.
- **Autonomous release engineering.** Release trains scheduled and executed by the platform; humans set policy, not push buttons.

---

## Cross-cutting invariants

- No cloud credentials in CI: OIDC federation only.
- No unsigned artifacts in any environment.
- No manual deploys: pipeline is the only path to prod.
- No mutable tags in registries: content-addressable digests only.
- Every pipeline event emits an audit record; audit log is authoritative.
- Every prod deploy has a documented, tested rollback that runs from Git alone.
