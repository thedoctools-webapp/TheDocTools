# Current roadmap

- [x] Reproduce representative tool pages locally, in preview, and on the published site.
- [x] Harden shared tool-page crash recovery for stale bundles and route navigation.
- [x] Repair the OCR PDF route crash caused by its browser-library import.
- [x] Complete a reliable catalog-wide runtime smoke check (381 routes); all tool routes render after excluding non-fatal backend/font notices.
- [ ] Resolve non-fatal React ref warnings in shared page/footer elements.
- [ ] Finish the reviewed backend cleanup: remove unused services/tables/files and consolidate admin pages.
- [ ] Complete remaining tool-page rollout: attach registry IDs everywhere and verify category coverage.
## Backend hardening (2026-09-13)
- Internal queue/token tables (ai_workflow_queue, oauth_dpop_nonces, webhook_pending_events, oauth_refresh_tokens, oauth_par_requests): anon/authenticated grants revoked, service_role only, documented via table comments (RLS-no-policy is intentional).
- All public functions pinned to search_path = public, pg_temp.
- Data-layer discoverability: SELECT revoked from anon/authenticated on every public table with no policy for that role (linter 1041 -> 705 issues).
- SECURITY DEFINER execute revoked from anon/authenticated except client-called RPCs and functions referenced by policies/views; re-granted anon execute on report_client_error + emit_service_event.
- Remaining (intentional/roadmap): tables that legitimately serve signed-in users, 3 extensions in public schema.
