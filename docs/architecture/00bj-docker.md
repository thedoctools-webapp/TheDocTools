# Docker Platform Architecture

Status: Specification | Owner: Platform Engineering & DevOps | Target: GA through 2030
Related: `00b-environment-config-management.md`, `17-observability.md`, `00bi-maintenance-mode.md`, `00bh-audit-logs.md`

> Scope note: the app itself runs on Lovable + Supabase (managed). This document defines the Docker architecture for the components we do own or will own: self-hosted workers, CI runners, local dev parity, ephemeral preview stacks, and the future extracted services (AI, marketplace, automation, enterprise APIs). It is written to remain valid as the platform migrates from PaaS-first to a hybrid Kubernetes footprint.

---

## 1. Docker Platform Overview

### 1.1 Purpose
Provide a **single, reproducible, secure container substrate** for every component the platform builds, tests, and runs outside the managed frontend/backend. Docker is the packaging and local-runtime standard; Kubernetes is the target orchestration when we extract services.

### 1.2 Business Goals
- Ship faster with reproducible builds and preview environments per PR.
- Reduce operational risk with immutable, signed, scanned images.
- Enable multi-cloud and enterprise on-prem deployments (self-hosted SKU).
- Cut infra spend through right-sized images and shared base layers.

### 1.3 Technical Goals
- **Reproducible**: same source + lockfile → byte-identical image (SOURCE_DATE_EPOCH).
- **Minimal**: distroless or Alpine bases, multi-stage builds, < 150 MB typical.
- **Secure by default**: non-root, read-only rootfs, no capabilities, signed with Cosign.
- **Portable**: OCI-compliant; runs identically on Docker, containerd, Kubernetes.
- **Observable**: standardized labels, structured logs to stdout, `/healthz` and `/readyz`.

### 1.4 Responsibilities
Owns: Dockerfiles, base image catalog, compose stacks, registry policy, image signing/scanning, local dev parity, ephemeral preview stacks, Kubernetes manifests for extracted services.

Does **not** own: the managed Supabase runtime, Vercel-hosted frontend deploys, application code, or business logic.

### 1.5 Module Boundaries
```
[Source repo] → [CI build] → [Registry (signed, scanned)]
        → [Local compose] [Preview envs] [Staging] [Production Kubernetes]
```
Producers: engineers, CI. Consumers: local Docker, preview infra, Kubernetes clusters, air-gapped enterprise installs.

### 1.6 Integration Strategy
One `Dockerfile` per service, one shared base-image catalog, one compose file per environment profile, one Helm chart per extracted service. Registry is the boundary: nothing runs an image that isn't signed and scanned.

---

## 2. Container Architecture

| Container | Responsibility | Base | Notes |
|---|---|---|---|
| **frontend-preview** | React/Vite build served by NGINX for on-prem or preview envs | `nginx:1.27-alpine` | Managed hosting on Vercel in prod; container is fallback and enterprise |
| **api-gateway** | Ingress edge, auth passthrough, rate limit, request id | `distroless/nodejs20` | Terminates TLS via NGINX/Traefik in front |
| **worker-generic** | Queue consumers (notifications, exports, webhooks) | `distroless/nodejs20` | One image, multiple deployments via CMD |
| **worker-ai** | AI provider calls, streaming, cost accounting | `distroless/nodejs20` | GPU variant available (CUDA base) |
| **worker-media** | Image/video/PDF transforms | `debian-slim` + ffmpeg/vips | Heaviest image; kept separate |
| **scheduler** | Cron/RRULE dispatcher for maintenance, exports, rollups | `distroless/nodejs20` | Singleton via leader election |
| **redis** | Cache, rate-limit buckets, ephemeral queues | `redis:7-alpine` | Managed in prod (Upstash/ElastiCache); local dev only |
| **postgres** | DB for local dev and CI | `postgres:16-alpine` | Prod uses managed Supabase; never self-run in prod |
| **nginx** | Reverse proxy, static, TLS in on-prem | `nginx:1.27-alpine` | Traefik alternative for k8s |
| **otel-collector** | Traces/metrics/logs gateway | `otel/opentelemetry-collector:0.x` | Sidecar or DaemonSet |
| **loki / promtail** | Log aggregation (self-host optional) | official | Grafana Cloud in managed setups |
| **prometheus / grafana** | Metrics + dashboards | official | Managed alternative preferred |
| **backup-runner** | Scheduled dumps, checksums, uploads | `debian-slim` | Runs against DB from a trusted network |
| **ci-runner** | GitHub Actions self-hosted runner (enterprise) | official | Optional |
| **ai-inference (future)** | Local model serving | CUDA + `distroless` | Kubernetes only |

Each image publishes standardized OCI labels: `org.opencontainers.image.source`, `.revision`, `.version`, `.created`, plus internal `com.doctools.service`, `.tier`, `.owner`.

---

## 3. Multi-Environment Strategy

| Environment | Purpose | Orchestrator | Data |
|---|---|---|---|
| **Local dev** | Fast inner loop | Docker Compose | Ephemeral Postgres + seeded fixtures |
| **Development** | Shared integration | Compose or small k8s | Isolated Supabase branch |
| **Testing (CI)** | Automated tests | Compose in Actions | Throwaway containers |
| **QA** | Manual QA + exploratory | Kubernetes | QA Supabase branch |
| **Staging** | Prod-parity rehearsal | Kubernetes | Staging Supabase branch |
| **Production** | Customer traffic | Kubernetes (managed) + Vercel + Supabase | Prod Supabase |
| **Disaster Recovery** | Warm standby | Kubernetes in secondary region | Cross-region replica |
| **Ephemeral previews** | Per-PR review | Compose on preview host or k8s namespace | Ephemeral schema |

Isolation rules:
- Separate registry paths per env (`registry/doctools/{service}:{env}-{sha}`).
- Separate secrets stores; no env-var reuse across envs.
- Separate networks and namespaces; no shared Redis or DB across envs.
- Config is env-vars only (Twelve-Factor); images are identical across envs.

---

## 4. Docker Image Strategy

- **Multi-stage builds** | `deps → build → runtime`. Runtime stage carries only artifacts + minimal runtime.
- **Minimal base images** | `distroless/nodejs20-debian12` or `alpine:3.20`. Debian slim only when native libs required.
- **Versioning** | SemVer for services; images tagged with `{semver}`, `{semver}-{sha}`, `{env}-latest` (moving), and `sha-{full}` (immutable).
- **Image tagging policy** | production always pulls by digest (`@sha256:...`), never by tag.
- **Image signing** | Cosign keyless with OIDC (GitHub Actions identity); admission controller verifies signatures in k8s.
- **Image scanning** | Trivy on build (CVEs, secrets, misconfig) + weekly rescans; block on `HIGH`/`CRITICAL` with SLA to fix.
- **SBOM** | Syft-generated SPDX SBOM published alongside image; stored 7 years.
- **Provenance** | SLSA level 3 attestations from build pipeline.
- **Private registry** | GitHub Container Registry (ghcr.io) primary; mirrored to cloud provider registry (ECR/GAR) for pull latency. Immutable tags enforced by policy.
- **Build optimization** | BuildKit cache mounts, remote cache in registry, `--platform=linux/amd64,linux/arm64` for multi-arch.

Every image ships with `/tini` as PID 1 to reap zombies unless the runtime already provides one.

---

## 5. Container Networking

- **Bridge networks (compose)** | one per stack; explicitly declared; no default bridge.
- **Internal networks** | services that must not be exposed sit on `internal: true` network; only the ingress container bridges to the public network.
- **Public networks** | only ingress (NGINX/Traefik) has host port bindings.
- **Service discovery** | Docker/K8s DNS; services address each other by service name; never by IP.
- **DNS resolution** | container DNS plus split-horizon for `*.svc.cluster.local` in k8s.
- **Ingress** | Traefik in k8s (dynamic config from CRDs) or NGINX in compose/on-prem.
- **Reverse proxy** | terminates TLS (Let's Encrypt via cert-manager), injects `X-Request-Id`, forwards headers.
- **Load balancing** | k8s Service (ClusterIP) + Ingress; L4 via cloud LB; L7 via Traefik with sticky sessions only where required.
- **Zero-trust** | mTLS between pods (Linkerd or Istio in later phase); NetworkPolicies default-deny with explicit allow-lists.

---

## 6. Storage Strategy

- **Named volumes** | for stateful containers (Postgres, Redis persistence, Prometheus TSDB) in dev/on-prem; managed disks in cloud.
- **Bind mounts** | only for local dev (source code hot reload); forbidden in prod images.
- **Persistent storage** | k8s PersistentVolumeClaim backed by cloud disk with snapshots enabled.
- **Secrets** | never baked into images. Sources of truth: Supabase Secrets, cloud KMS, or Kubernetes Secrets sealed via SOPS/Sealed-Secrets. Mounted as files at `/run/secrets/`.
- **Configurations** | ConfigMaps / env vars only; no config files in images beyond compiled defaults.
- **Backup volumes** | dedicated volume mounted by backup-runner; snapshot lifecycle managed by cloud.
- **Temporary storage** | `tmpfs` mounts for scratch, sized explicitly; container rootfs is read-only.
- **Log storage** | logs to stdout; collector persists; no log files in container filesystem.

---

## 7. Container Security

- **Least privilege** | drop all Linux capabilities; add back only what the process needs (`NET_BIND_SERVICE` for ports < 1024, or bind unprivileged and let ingress remap).
- **Non-root** | `USER 10001:10001` in Dockerfile; enforced by k8s `runAsNonRoot: true`.
- **Read-only rootfs** | `readOnlyRootFilesystem: true`; writable paths mounted as tmpfs.
- **Secrets management** | env-var secrets only for non-sensitive; sensitive values mounted as files with `0400` perms; rotation via external secrets operator.
- **Image scanning** | Trivy in CI + registry scanning + admission controller (Kyverno/OPA) rejects unscanned or high-severity images.
- **Vulnerability detection** | continuous re-scan; issues tracked in security backlog with SLA (Critical 24h, High 7d).
- **Container isolation** | user namespaces, seccomp default profile, AppArmor/SELinux profiles, no `--privileged`, no `hostNetwork`, no `hostPID`.
- **Runtime security** | Falco or equivalent watches for shell spawns, unexpected network, file writes to sensitive paths.
- **Supply chain** | Cosign signature + SLSA attestation + SBOM. Base images pinned by digest; renovate bot proposes updates weekly.

---

## 8. Relationships

| System | Relationship |
|---|---|
| **CI/CD** | Builds, signs, scans, pushes images; deploys via GitOps. |
| **GitHub Actions** | Primary runner; OIDC identity for keyless signing and cloud auth (no long-lived keys). |
| **Kubernetes** | Runtime for workers and extracted services; consumes images by digest. |
| **Monitoring** | Prometheus scrapes `/metrics`; Grafana dashboards per service. |
| **Logging** | stdout → OTel Collector → Loki/Grafana Cloud. |
| **Analytics** | Read-only consumer of container metrics for capacity planning. |
| **API Platform** | Runs as containers behind ingress; scaled by HPA. |
| **Database** | Managed Supabase in prod; containerized Postgres in dev/CI only. |
| **Storage** | S3-compatible object storage accessed by workers; credentials via IRSA/Workload Identity. |
| **Administration** | Admin UI containerized alongside main app; RBAC gated. |
| **Future AI Platform** | GPU node pool; specialized images (CUDA); autoscaled. |

---

## 9. Deployment Architecture

- **Docker Compose** | dev, CI, on-prem enterprise, ephemeral previews. One `docker-compose.yml` + per-env overlay (`compose.dev.yml`, `compose.staging.yml`).
- **Production deployment** | Kubernetes managed (EKS/GKE/AKS) with GitOps (Argo CD or Flux). Rolling default; blue-green for risky migrations; canary for user-visible changes.
- **Blue-green** | two Deployments (`blue`/`green`), Service selector flip via GitOps PR; enabled by weighted ingress for warm-up.
- **Rolling** | `maxSurge=25%`, `maxUnavailable=0`, `progressDeadlineSeconds=600`; auto-rollback on failed readiness.
- **Canary** | Argo Rollouts or Flagger; weighted by header, tenant, or percent; auto-promote on SLO green.
- **Rollback** | `kubectl rollout undo` or GitOps revert; images referenced by digest so rollback is deterministic.
- **Health checks** | `/healthz` (liveness, cheap), `/readyz` (readiness, dependencies), `/startupz` (slow startup guard). Prod thresholds tuned to avoid flapping.
- **Auto recovery** | k8s restart policy `Always`; PodDisruptionBudgets; Cluster Autoscaler; Karpenter for right-sizing.

Deployment ties into the Maintenance Mode module: blue-green flip is a maintenance window of type `blue_green`.

---

## 10. Folder Structure

```
docker/
├── dockerfiles/           One Dockerfile per service, plus base images
│   ├── base/              Shared base images (node-runtime, node-builder, cuda-runtime)
│   └── services/          service-specific: frontend, api-gateway, worker-*, scheduler
├── compose/               Compose stacks
│   ├── development/       docker-compose + overlays for local dev
│   ├── staging/           On-prem/staging compose (rarely used once k8s is live)
│   └── production/        Enterprise on-prem prod compose
├── scripts/               Build, tag, sign, scan, seed, migrate helpers
├── volumes/               Volume declarations and lifecycle docs
├── configs/               Non-secret runtime configs mounted as ConfigMaps
├── nginx/                 Reverse proxy configs, TLS templates, security headers
├── monitoring/            Prometheus rules, Grafana dashboards as code
├── logging/               OTel Collector, Loki, Promtail configs
├── security/              Trivy policy, Cosign keys metadata, Kyverno policies, seccomp profiles
├── backups/               Backup-runner scripts, retention policies
├── tests/                 Container smoke tests, structure tests, security tests
└── shared/                Reusable snippets: entrypoints, healthcheck helpers, wait-for scripts
```

Each directory has a `README.md` documenting purpose, ownership, and change process.

---

## 11. Validation Rules

- **Images** | container-structure-tests assert non-root, healthcheck present, expected files, no `apt` caches left over.
- **Container health** | `/healthz` returns 200 within 5 s of process start; `/readyz` returns 200 only when dependencies (DB, Redis) are reachable.
- **Networking** | compose networks declared explicitly; no default bridge; k8s NetworkPolicies mandatory per namespace.
- **Volumes** | named; backup policy declared in `docker/volumes/README.md`.
- **Env vars** | schema in `configs/env.schema.json`; CI fails if unknown var used or required var missing.
- **Secrets** | never in env files committed to git; git-secrets / gitleaks in CI; sealed-secrets or SOPS for k8s.
- **Compose files** | linted with `docker compose config`; version pinned; no `latest` tags.
- **Deployment configs** | Kustomize/Helm linted; policy checks via Kyverno; images referenced by digest in prod.

---

## 12. Performance

- **Layer caching** | order Dockerfile from least to most frequently changing; `COPY package.json + lockfile` before `COPY src`.
- **Image optimization** | multi-stage; `--production` installs; strip debug symbols; remove docs/man pages; use distroless.
- **Resource limits** | `requests` and `limits` set for every container; OOMKill visible via alerts.
- **Memory** | Node `--max-old-space-size` aligned to container limit; heap dumps to volume on OOM in staging.
- **CPU** | avoid CPU limits on latency-sensitive services (throttling risk); use requests + priority class instead.
- **Network** | HTTP keep-alive, connection pooling, gRPC where multiplexing helps.
- **Volume** | prefer local NVMe SSD for cache volumes; separate log and data volumes.
- **Startup** | lazy-load heavy deps; use `--startupProbe` to accommodate; pre-warm caches during rolling deploys.

---

## 13. Monitoring

- **Container health** | cAdvisor / kubelet metrics; alert on `ContainerNotReady` > 5 min.
- **CPU / Memory / Disk / Network** | scraped per container; per-service dashboards.
- **Restarts** | alert on > 3 restarts in 15 min per pod.
- **Health checks** | success ratio SLI; alert on < 99% over 5 min.
- **Deployment status** | Argo CD sync status, rollout progress, canary metrics.
- **Image freshness** | dashboards of image age; alert on any prod image > 30 days without patch.
- **Cost** | Kubecost or equivalent; per-namespace and per-team chargeback.

---

## 14. Logging

All logs to `stdout` in structured JSON (`ts`, `level`, `service`, `trace_id`, `span_id`, `msg`).

- **Container logs** | collected by OTel Collector / Promtail.
- **Application logs** | structured with correlation ids.
- **System logs** | node journald forwarded to SIEM.
- **Access logs** | ingress logs sampled 100% for errors, 10% for success; PII redacted.
- **Error logs** | mirrored to error-reports pipeline (module 17).
- **Security logs** | Falco alerts, admission controller decisions, image pull denials.
- **Deployment logs** | GitOps controller events with git ref.
- **Audit logs** | k8s API server audit policy piped to SIEM.

Retention: hot 14 days, warm 90 days, cold 1 year (7 years for security/audit).

---

## 15. Disaster Recovery

- **Automatic recovery** | k8s reschedules pods on node failure; HPA restores capacity.
- **Restart policies** | compose `restart: unless-stopped`; k8s `Always`.
- **Backup strategy** | volume snapshots hourly (retain 24), daily (retain 30), weekly (retain 12); Supabase managed backups authoritative for DB.
- **Restore strategy** | documented, rehearsed quarterly; RTO 30 min, RPO 5 min for critical services.
- **High availability** | multi-AZ node pools; anti-affinity on Deployments; PDB `minAvailable: 1`.
- **Failover** | secondary region warm standby with GitOps sync + read replica; DNS failover via provider health checks.
- **Multi-region recovery** | active/passive today, active/active roadmap.
- **Disaster simulation** | quarterly game day: kill AZ, kill region, corrupt image, revoke registry credentials.

---

## 16. Event-Driven Operations

Container events published to internal bus (topic `infra.*`):

| Event | Consumers |
|---|---|
| `image.built` | Registry policy, changelog generator |
| `image.signed` | Admission controller trust store |
| `image.scanned` | Security dashboard, deploy gate |
| `container.started` | Service registry, health tracker |
| `container.stopped` | Cost tracker, HA controller |
| `deployment.started` | Maintenance module (opens window), SIEM |
| `deployment.completed` | Analytics, notification, changelog |
| `healthcheck.failed` | Alerting, auto-rollback controller |
| `restart.triggered` | Incident tool if > threshold |
| `backup.completed` | Compliance reporter, storage tracker |
| `recovery.initiated` | On-call pager, comms bot |

Consumers idempotent by event id; bus is Kafka in k8s, LISTEN/NOTIFY in compose.

---

## 17. Testing Strategy

- **Build tests** | Dockerfile lint (hadolint), reproducibility check (build twice, diff digests).
- **Container tests** | container-structure-tests (files, users, commands, metadata).
- **Integration** | compose stack spins up in CI; smoke tests hit ingress; DB migrations applied.
- **Security** | Trivy image scan, Trivy config scan, Kyverno policy tests, secret scanning.
- **Performance** | k6 against ephemeral env; capture resource utilization.
- **Load** | staged ramp to 2× projected peak; report bottlenecks.
- **Chaos** | LitmusChaos or chaos-mesh: pod kill, network partition, disk pressure, DNS chaos.
- **Regression** | golden image digests recorded; CI fails on unintended base image change.

CI gates: no `HIGH`/`CRITICAL` CVEs, non-root verified, signed, SBOM attached.

---

## 18. Scalability

- **Millions of users** | HPA on CPU + custom metrics (queue depth, RPS); Cluster Autoscaler or Karpenter for nodes.
- **Enterprise customers** | dedicated node pools per enterprise tenant available in SKU; taints/tolerations for isolation.
- **Horizontal scaling** | all services stateless; state in Postgres/Redis/Object Storage.
- **Distributed services** | Kafka for async, gRPC for sync inter-service; service mesh for retries and observability.
- **Kubernetes migration** | already Kubernetes-first for workers; extracted services adopt same Helm chart template.
- **Microservices** | one image = one bounded context; shared libs published as internal packages, not runtime coupling.
- **Global regions** | per-region clusters; global control plane in one region; tenant residency respected.
- **Hybrid cloud** | image portability guaranteed by OCI compliance; enterprise on-prem uses same images as SaaS.

---

## 19. Common Anti-Patterns

| Anti-pattern | Consequence | Mitigation |
|---|---|---|
| Running as root | Container escape risk | `USER` in Dockerfile + `runAsNonRoot` in k8s |
| Large images | Slow pulls, larger attack surface | Multi-stage + distroless; CI enforces size budget |
| No multi-stage builds | Build tools shipped to prod | Template Dockerfiles require multi-stage |
| Hardcoded secrets | Credential leaks | gitleaks in CI; secrets from KMS at runtime |
| Poor volume management | Data loss on restart | Named volumes + declared backup policy |
| Weak networking | Lateral movement | Default-deny NetworkPolicy + mesh mTLS |
| Ignoring health checks | Zombie containers behind LB | Mandatory `/healthz` + `/readyz` in template |
| No resource limits | Noisy neighbor OOMs | Requests + limits required; admission controller enforces |
| `latest` tag in prod | Non-reproducible deploys | Deploy by digest; `latest` blocked in prod |
| Mutable images | Rebuild changes behavior | Content-addressed digests, immutable tags |
| Logs to files | Data loss on container death | Logs to stdout only |
| Building in prod | Slow deploys, drift | Registry is the artifact boundary |

---

## 20. Enterprise Best Practices

- **Containerization** | one process per container, one concern per image, Twelve-Factor throughout.
- **Infrastructure** | IaC (Terraform + Helm + Kustomize); everything in git; drift detection.
- **Security** | signed, scanned, non-root, read-only, least-capability, SBOM, provenance.
- **Performance** | budgets per image (size, cold start, RSS); enforced in CI.
- **Deployment** | GitOps, progressive delivery, deterministic rollback, tied to Maintenance module.
- **Monitoring** | golden signals (latency, traffic, errors, saturation) per service; SLOs.
- **Maintainability** | shared base images, templated Dockerfiles, ownership labels on every image.
- **Operational excellence** | game days, runbooks, on-call rotations, blameless post-mortems.
- **Cloud-native** | portable across clouds; no vendor-specific APIs in service code (abstracted behind adapters).

---

## 21. Implementation Roadmap

### Phase 1 | Foundation
- Objectives: standardize local dev + CI images.
- Deliverables: base image catalog, template Dockerfile, `docker/compose/development/`, hadolint + Trivy in CI, ghcr.io registry, image signing keyless with Cosign.
- Dependencies: GitHub Actions.
- Priority: P0 | Complexity: M.
- Validation: local `docker compose up` runs full stack; CI blocks on High/Critical CVEs.

### Phase 2 | Preview Environments
- Objectives: per-PR ephemeral stack.
- Deliverables: preview host + compose per PR + teardown job; seeded fixtures.
- Priority: P1 | Complexity: M.
- Validation: PR bot posts URL within 5 min.

### Phase 3 | Kubernetes for Workers
- Objectives: move async workers to managed k8s.
- Deliverables: Helm chart template, ArgoCD, HPA, PDB, NetworkPolicy, cert-manager, Traefik ingress, OTel Collector.
- Priority: P0 | Complexity: L.
- Validation: workers survive AZ loss; deploys rolling with zero errors.

### Phase 4 | Progressive Delivery
- Objectives: canary + blue-green.
- Deliverables: Argo Rollouts + Flagger; SLO-based promotion; auto-rollback.
- Dependencies: Observability SLOs.
- Priority: P1 | Complexity: L.

### Phase 5 | Enterprise On-Prem
- Objectives: air-gapped install.
- Deliverables: signed image bundle, offline compose stack, license validator, backup/restore runbook.
- Priority: P2 | Complexity: L.

### Phase 6 | Multi-Region Active/Active
- Objectives: global low-latency + DR.
- Deliverables: multi-cluster GitOps, global LB, data replication strategy, residency routing.
- Priority: P2 | Complexity: XL.

### Phase 7 | AI Workloads
- Objectives: GPU node pools + model serving.
- Deliverables: CUDA base image, KServe or Triton, autoscaling on queue depth, cost dashboards.
- Priority: P2 | Complexity: L.

---

## 22. Future Readiness

- **Kubernetes native** | already the default target from Phase 3; Helm charts version-locked with services.
- **Service mesh** | Linkerd (default) or Istio (enterprise) for mTLS, retries, traffic shifting, zero-code observability.
- **Multi-cloud** | avoid managed-only APIs in code; abstract queue, blob, secret manager behind interfaces; deploy same images to EKS/GKE/AKS.
- **Edge computing** | slim variants of chosen images (< 30 MB) for edge runtimes (Fly Machines, Cloudflare Containers) once available.
- **GitOps** | Argo CD manifests are source of truth; PR-driven changes; auto-sync with drift detection.
- **AI workloads** | GPU node pools, model registry, feature store, batch + online inference patterns.
- **Container registry automation** | Renovate bot, auto-rebuild on base image CVE, automated re-sign and re-scan.
- **Supply chain security** | SLSA level 4 target: hermetic builds, two-party review of build system, verifiable provenance end-to-end.
- **Distributed containers** | WASM-based sidecars for policy and edge logic (SpinKube / wasmCloud) once ecosystem matures.
- **Self-healing** | Kubernetes operators for stateful services; anomaly-driven remediation via Maintenance Mode integration.

Stable interfaces (OCI images, Helm chart schema, event topics) ensure each of these is additive rather than disruptive.
