# DR Failover Runbook | Cross-region

**Owner:** Platform SRE | **Review:** monthly drill logged in `restore_drills` + `dr_failover_events`

## Topology
- **Primary region:** `us` (Supabase primary project)
- **Standby regions:** `eu`, `ap` (read replicas / warm standby)
- **Storage:** Cross-region replicated buckets (see `docs/engineering/volume-13/01-cloud-storage-architecture.md`)
- **DNS:** Custom-domain routing lives in `tenant_domains`; failover flips the app CNAME target.

## Objectives
- **RTO:** 30 min | **RPO:** 5 min (PITR window covers this).

## Drill (monthly, non-destructive)
1. Trigger `restore-drill-run` (already scheduled monthly). Confirm `passed` in `/admin/dr`.
2. From Admin > DR, click **Record failover drill**. Enter `from_region`, `to_region`, observed RTO/RPO, notes.
3. Verify read-only replica lag < 5s via `supabase--db_health` (or the equivalent standby probe).
4. Post the drill summary in the #platform-ops channel.

## Real failover (primary unavailable)
1. Declare incident. Page on-call. Confirm primary is truly down (status page + `supabase--cloud_status`).
2. Promote the target-region replica to primary (Supabase support ticket / self-serve promotion where available).
3. Update `VITE_SUPABASE_URL` + regional edge function env vars via secrets tool; redeploy edge functions.
4. Flip DNS: point `app.doctools.io` and each verified `tenant_domains.domain` CNAME to the new region.
5. Set every `tenant_regions.region` writeable state to the new primary; freeze tenant creation for 15 min.
6. Insert a `dr_failover_events` row with `status='executed'` and measured RTO/RPO.
7. Post-mortem within 5 business days.

## Rollback
- If primary recovers within 30 min AND no writes hit the promoted replica, revert DNS + secrets and mark the event `status='rolled_back'`.
- If writes occurred, do NOT roll back; schedule a reverse replication window.

## Evidence
- Monthly drills: `SELECT * FROM restore_drills ORDER BY started_at DESC LIMIT 12;`
- Failover events: `SELECT * FROM dr_failover_events ORDER BY started_at DESC;`
- Both feed the SOC 2 evidence bundle (`compliance-bundle` function).
