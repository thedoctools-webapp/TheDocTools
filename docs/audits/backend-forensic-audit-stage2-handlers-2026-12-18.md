# The DocTools - Backend audit, Stage 2: handler request tests and full test run

Date: 18 December 2026 | Read-only apart from one repair listed in section 3. Nothing deleted, no schedule changed, nothing published.

## 1. Full test run - Passed
- 193 test files, 1,672 tests, all passed (40 s). Code check passed earlier today.

## 2. Visitor requests to every server handler - 113 of 113 answered
Each handler received one POST with missing input and one GET, sent as a visitor (public key only, no sign-in). Four submission handlers received deliberately unreadable input so that no record was written.

| Answer to POST | Handlers |
|---|---|
| 401 refused, sign-in required | 88 |
| 400 missing or invalid input rejected | 14 |
| 200 public by design (sitemap, API description, sign-in discovery documents, public keys, passkey sign-in start) | 6 |
| 404 no such path (public API root, trust page API) | 2 |
| 410 retired (old SCIM) | 1 |
| 503 closed until configured (billing webhook) | 1 |
| 500 internal error (webhook settings) | 1 - see section 3 |

- No handler returned private data to a visitor.
- No handler ran a privileged job for a visitor.
- Slowest answer: api-gateway, 7.6 s on first call (cold start; 3.7 s on the second). All others under 5 s.
- Side effect of the test: two passkey sign-in challenges were created (they expire on their own). No other record was written.

## 3. Finding BA-2-01 (Medium): webhook settings handler failed for every caller - repaired, Verified as a visitor
- Component: `webhook-platform` handler.
- Evidence: 500 "Unexpected error" to every request, signed in or not.
- Root cause: the handler loaded a 2024 version of the sign-in library that has no `getClaims`, so the caller check itself crashed. It failed closed: nobody got in, but organisation webhook settings could not be used at all.
- Fix: one line, load the current library like the 13 other handlers using the same check. Reversible.
- Verification: visitor requests now get 401 "Authentication required" (3 of 3). The signed-in path is Not Tested (no real session used, per the simulated-sign-ins rule).

## 4. Finding BA-2-02 (Low): request counters and log records trusted a typed address - fixed, Verified as a visitor
- Component: `webhook-platform`, `webhook-dispatch`, `trust-api`, `log-drain`, the public API caller (request counters); `track-ingest`, `security-center`, `auth-event`, `api-gateway`, admin audit records and sign-in audit records (address written to logs).
- Root cause: the first forwarded address was used, which a sender can type. A sender could reset a counter on every request, or put a false address into an audit record.
- Fix: all eleven places now read the platform-written address through one shared function. No record already saved was changed. Reversible.
- Verification: 420 visitor requests in 9 seconds, each with a different typed address, against a 180-per-minute counter: 166 answered, 254 refused with 429. The same 113-handler visitor test repeated after the update: every answer identical except the repaired handler (500 to 401). One new rule test (7 of 7 pass). The address written to audit records is Not Tested with a signed-in account.

## 5. Not tested in this stage
- Signed-in success paths, expired sign-ins, duplicate and concurrent submissions per handler (needs real sessions).
- Database failure and network interruption cases.
- The 11 report tasks (no run in the visible window).
- Fresh deep security scan (last: 15 December).
- Load testing.
- All 355 tools on screen today (last full pass 15-16 December).

## 6. Per-handler results
| Handler | POST | GET | Slowest (s) | Result |
|---|---|---|---|---|
| admin-directory | 401 | 401 | 2.4 | Passed: refused |
| ai-agent-resume | 401 | 405 | 2.0 | Passed: refused |
| ai-agent-run | 401 | 405 | 2.4 | Passed: refused |
| ai-agent-runs-digest | 401 | 401 | 0.7 | Passed: refused |
| ai-agent-scheduler | 401 | 401 | 0.6 | Passed: refused |
| ai-budget-alerts | 401 | 401 | 0.9 | Passed: refused |
| ai-chat | 401 | 405 | 2.4 | Passed: refused |
| ai-cost-monthly-digest | 401 | 401 | 0.7 | Passed: refused |
| ai-gateway | 401 | 405 | 3.1 | Passed: refused |
| ai-knowledge-ingest | 401 | 405 | 1.8 | Passed: refused |
| ai-run | 401 | 401 | 1.2 | Passed: refused |
| ai-run-heavy | 401 | 401 | 1.4 | Passed: refused |
| ai-workflow-approve | 401 | 405 | 2.1 | Passed: refused |
| ai-workflow-dispatch | 401 | 401 | 1.5 | Passed: refused |
| ai-workflow-run | 401 | 401 | 2.1 | Passed: refused |
| ai-workflow-worker | 401 | 401 | 2.7 | Passed: refused |
| alert-webhook-retry-pump | 401 | 401 | 0.6 | Passed: refused |
| analytics-ingest | 400 | 405 | 4.1 | Passed: rejects missing or invalid input |
| analytics-rollup | 401 | 401 | 1.0 | Passed: refused |
| api-gateway | 401 | 401 | 7.6 | Passed: refused |
| api-keys | 401 | 401 | 2.6 | Passed: refused |
| audit-archive | 401 | 401 | 0.8 | Passed: refused |
| audit-export | 401 | 405 | 1.4 | Passed: refused |
| auth-event | 401 | 401 | 2.6 | Passed: refused |
| authz-decide | 401 | 405 | 1.8 | Passed: refused |
| authz-maintenance | 401 | 401 | 1.0 | Passed: refused |
| billing-checkout | 401 | 401 | 2.3 | Passed: refused |
| billing-webhook | 503 | 503 | 1.2 | Passed: closed until configured |
| category-analytics-rollup | 401 | 401 | 2.3 | Passed: refused |
| category-events-pump | 401 | 401 | 0.7 | Passed: refused |
| category-suggest | 401 | 405 | 2.5 | Passed: refused |
| compliance-bundle | 401 | 401 | 3.7 | Passed: refused |
| content-stale-report | 401 | 401 | 2.3 | Passed: refused |
| dsr-verify | 401 | 400 | 2.1 | Passed: rejects missing or invalid input |
| email-lifecycle-tick | 401 | 401 | 2.2 | Passed: refused |
| error-groups-digest | 401 | 401 | 0.6 | Passed: refused |
| evaluate-prompt | 401 | 405 | 2.3 | Passed: refused |
| execution-artifact | 401 | 401 | 1.5 | Passed: refused |
| execution-health | 401 | 401 | 1.4 | Passed: refused |
| execution-rollout-guard | 401 | 401 | 1.0 | Passed: refused |
| execution-run | 401 | 401 | 1.5 | Passed: refused |
| execution-worker | 401 | 401 | 1.2 | Passed: refused |
| file-delete | 401 | 401 | 2.3 | Passed: refused |
| file-download | 401 | 401 | 1.5 | Passed: refused |
| file-lifecycle-tick | 401 | 401 | 4.8 | Passed: refused |
| file-share-create | 401 | 401 | 4.4 | Passed: refused |
| file-share-download | 400 | 400 | 1.6 | Passed: rejects missing or invalid input |
| file-upload-complete | 401 | 401 | 1.8 | Passed: refused |
| file-upload-init | 401 | 401 | 2.4 | Passed: refused |
| file-version-restore | 401 | 401 | 1.4 | Passed: refused |
| file-virus-scan | 401 | 401 | 1.5 | Passed: refused |
| finops-rollup | 401 | 401 | 1.6 | Passed: refused |
| invitation-accept | 401 | 405 | 1.6 | Passed: refused |
| log-drain | 400 | 400 | 3.1 | Passed: rejects missing or invalid input |
| marketplace-install-rollup | 401 | 401 | 1.3 | Passed: refused |
| marketplace-reconcile-run | 401 | 401 | 1.8 | Passed: refused |
| mcp | 401 | 401 | 3.5 | Passed: refused |
| mcp-resource | 401 | 401 | 1.9 | Passed: refused |
| mfa-recovery | 401 | 405 | 1.1 | Passed: refused |
| monitoring-ingest | 400 | 405 | 2.5 | Passed: rejects missing or invalid input |
| notification-digest | 401 | 401 | 0.7 | Passed: refused |
| notification-dispatch | 401 | 401 | 2.2 | Passed: refused |
| notification-unsubscribe | 400 | 400 | 0.6 | Passed: rejects missing or invalid input |
| notify-maintenance | 401 | 401 | 0.6 | Passed: refused |
| notify-send | 401 | 401 | 0.7 | Passed: refused |
| notify-worker | 401 | 401 | 0.6 | Passed: refused |
| oauth-authorize | 401 | 401 | 1.5 | Passed: refused |
| oauth-device-authorize | 400 | 405 | 1.8 | Passed: rejects missing or invalid input |
| oauth-device-verify | 401 | 405 | 1.4 | Passed: refused |
| oauth-discovery | 200 | 200 | 0.5 | Passed: public by design |
| oauth-introspect | 400 | 405 | 1.0 | Passed: rejects missing or invalid input |
| oauth-jwks | 200 | 200 | 1.4 | Passed: public by design |
| oauth-jwks-rotate | 401 | 405 | 2.4 | Passed: refused |
| oauth-par | 400 | 405 | 1.7 | Passed: rejects missing or invalid input |
| oauth-protected-resource | 200 | 200 | 0.5 | Passed: public by design |
| oauth-revoke | 400 | 405 | 1.1 | Passed: rejects missing or invalid input |
| oauth-token | 400 | 405 | 1.1 | Passed: rejects missing or invalid input |
| oauth-userinfo | 401 | 401 | 1.7 | Passed: refused |
| openapi-spec | 200 | 200 | 4.0 | Passed: public by design |
| outbox-pump | 401 | 401 | 0.6 | Passed: refused |
| rest-v1 | 404 | 200 | 0.9 | Passed: public by design |
| restore-drill-run | 401 | 401 | 2.4 | Passed: refused |
| scim | 410 | 410 | 1.0 | Passed: retired |
| scim-tokens | 401 | 401 | 1.4 | Passed: refused |
| scim-v2 | 401 | 401 | 1.5 | Passed: refused |
| security-center | 401 | 401 | 1.5 | Passed: refused |
| send-email | 401 | 401 | 2.0 | Passed: refused |
| siem-push | 401 | 401 | 1.3 | Passed: refused |
| siem-stream | 401 | 401 | 1.6 | Passed: refused |
| sitemap | 200 | 200 | 1.8 | Passed: public by design |
| slo-compute | 401 | 401 | 2.3 | Passed: refused |
| tenant-domain-verify | 401 | 405 | 1.5 | Passed: refused |
| tool-health-runner | 401 | 401 | 0.9 | Passed: refused |
| tool-lifecycle | 401 | 401 | 2.2 | Passed: refused |
| tool-recommend | 401 | 405 | 1.6 | Passed: refused |
| track-ingest | 400 | 405 | 1.6 | Passed: rejects missing or invalid input |
| trust-api | 404 | 200 | 0.6 | Passed: public by design |
| unsubscribe | 400 | 400 | 0.6 | Passed: rejects missing or invalid input |
| web-vitals-ingest | 400 | 405 | 2.2 | Passed: rejects missing or invalid input |
| web-vitals-rollup | 401 | 401 | 1.5 | Passed: refused |
| webauthn-auth-options | 200 | 200 | 2.1 | Passed: public by design |
| webauthn-auth-verify | 400 | 400 | 1.0 | Passed: rejects missing or invalid input |
| webauthn-register-options | 401 | 401 | 1.6 | Passed: refused |
| webauthn-register-verify | 401 | 401 | 2.2 | Passed: refused |
| webhook-admin | 401 | 401 | 1.5 | Passed: refused |
| webhook-delivery-pump | 401 | 401 | 0.7 | Passed: refused |
| webhook-digest-pump | 401 | 401 | 1.0 | Passed: refused |
| webhook-dispatch | 401 | 401 | 0.6 | Passed: refused |
| webhook-health-digest | 401 | 401 | 0.6 | Passed: refused |
| webhook-maintenance | 401 | 401 | 1.6 | Passed: refused |
| webhook-platform | 500 | 500 | 2.0 | Failed, then repaired (now 401) |
| webhook-worker | 401 | 401 | 1.5 | Passed: refused |
| workspace-invite | 401 | 401 | 1.1 | Passed: refused |
