// Org-scoped webhook management: list/create/update/delete subscriptions,
// list deliveries, test-fire, and replay failed deliveries.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { assertPublicUrl } from '../_shared/ssrf.ts';
import { getCaller, callerClient, isOrgAdmin, problem, ok, auditLog, serviceClient } from '../_shared/authz.ts';

function randomSecret(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return 'whsec_' + Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** A destination must be a public https address; private and internal ones are refused when saved, not only when sent. */
function destinationProblem(raw: string): string | null {
  if (raw.length > 2000 || !/^https:\/\//i.test(raw)) return 'https URL required';
  try {
    const parsed = assertPublicUrl(raw);
    if (parsed.username || parsed.password) return 'URL must not contain sign-in details';
  } catch {
    return 'URL must be a public address';
  }
  return null;
}
const isEventList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length <= 100 && v.every((e) => typeof e === 'string' && e.length > 0 && e.length <= 120);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const caller = await getCaller(req);
  if (!caller) return problem(401, 'unauthorized', 'Not authenticated');
  const sb = callerClient(req);
  const url = new URL(req.url);
  const orgId = url.searchParams.get('org_id');
  if (!orgId) return problem(400, 'bad_request', 'org_id required');
  if (!(await isOrgAdmin(sb, caller.userId, orgId)) && !caller.isPlatformAdmin) {
    return problem(403, 'forbidden', 'Org admin required');
  }
  const action = url.searchParams.get('action') ?? 'list';

  try {
    if (req.method === 'GET' && action === 'list') {
      const { data, error } = await sb
        .from('webhooks')
        .select('id, url, description, events, is_active, digest_mode, digest_topics, created_at, updated_at')
        .eq('org_id', orgId)
        .order('created_at', { ascending: false });
      if (error) return problem(500, 'db_error', error.message);
      return ok({ webhooks: data ?? [] });
    }

    if (req.method === 'GET' && action === 'deliveries') {
      const webhookId = url.searchParams.get('webhook_id');
      const limit = Math.min(200, Number(url.searchParams.get('limit') ?? 50));
      let q = sb
        .from('webhook_deliveries')
        .select('id, webhook_id, event, response_status, status, attempts, delivered_at, next_retry_at, last_error, created_at')
        .order('created_at', { ascending: false })
        .limit(limit);
      if (webhookId) {
        q = q.eq('webhook_id', webhookId);
      } else {
        const { data: hooks } = await sb.from('webhooks').select('id').eq('org_id', orgId);
        const ids = (hooks ?? []).map((h) => h.id);
        if (ids.length === 0) return ok({ deliveries: [] });
        q = q.in('webhook_id', ids);
      }
      const { data, error } = await q;
      if (error) return problem(500, 'db_error', error.message);
      return ok({ deliveries: data ?? [] });
    }

    const body = req.method !== 'GET' ? await req.json().catch(() => ({})) : {};

    if (req.method === 'POST' && action === 'create') {
      const targetUrl = String(body?.url ?? '').trim();
      const events: string[] = Array.isArray(body?.events) ? body.events : [];
      const description = body?.description ?? null;
      const digestMode = ['immediate', 'hourly', 'daily'].includes(body?.digest_mode) ? body.digest_mode : 'immediate';
      const digestTopics: string[] = Array.isArray(body?.digest_topics) ? body.digest_topics : [];
      const urlProblem = destinationProblem(targetUrl);
      if (urlProblem) return problem(400, 'bad_request', urlProblem);
      if (events.length === 0 || !isEventList(events)) return problem(400, 'bad_request', 'at least one event required');
      const svc = serviceClient();
      const secret = randomSecret();
      const { data, error } = await svc
        .from('webhooks')
        .insert({
          org_id: orgId,
          url: targetUrl,
          description,
          events,
          secret,
          is_active: true,
          digest_mode: digestMode,
          digest_topics: digestTopics,
          created_by: caller.userId,
        })
        .select('id, url, description, events, is_active, digest_mode, digest_topics, created_at, updated_at')
        .single();
      if (error) return problem(500, 'db_error', error.message);
      await auditLog(caller.userId, 'webhook.created', 'webhook', data.id, { url: targetUrl, events, org_id: orgId }, req);
      return ok({ webhook: data, secret }, 201);
    }

    if (req.method === 'POST' && action === 'update') {
      const id = String(body?.id ?? '');
      if (!id) return problem(400, 'bad_request', 'id required');
      const patch: Record<string, unknown> = {};
      if (typeof body?.url === 'string') {
        const urlProblem = destinationProblem(body.url.trim());
        if (urlProblem) return problem(400, 'bad_request', urlProblem);
        patch.url = body.url.trim();
      }
      if (body?.events !== undefined) {
        if (!isEventList(body.events) || body.events.length === 0) return problem(400, 'bad_request', 'events must be a list of event names');
        patch.events = body.events;
      }
      if (typeof body?.description === 'string' || body?.description === null) patch.description = body.description;
      if (typeof body?.is_active === 'boolean') patch.is_active = body.is_active;
      if (['immediate', 'hourly', 'daily'].includes(body?.digest_mode)) patch.digest_mode = body.digest_mode;
      if (Array.isArray(body?.digest_topics)) patch.digest_topics = body.digest_topics;
      const { data, error } = await sb
        .from('webhooks')
        .update(patch)
        .eq('id', id)
        .eq('org_id', orgId)
        .select('id, url, description, events, is_active, digest_mode, digest_topics, created_at, updated_at')
        .maybeSingle();
      if (error) return problem(500, 'db_error', error.message);
      if (!data) return problem(404, 'not_found', 'webhook not found');
      await auditLog(caller.userId, 'webhook.updated', 'webhook', id, { patch, org_id: orgId }, req);
      return ok({ webhook: data });
    }

    if (req.method === 'POST' && action === 'rotate_secret') {
      const id = String(body?.id ?? '');
      if (!id) return problem(400, 'bad_request', 'id required');
      const secret = randomSecret();
      const svc = serviceClient();
      // ensure ownership before rotating
      const { data: existing } = await sb.from('webhooks').select('id').eq('id', id).eq('org_id', orgId).maybeSingle();
      if (!existing) return problem(404, 'not_found', 'webhook not found');
      const { error } = await svc.from('webhooks').update({ secret }).eq('id', id);
      if (error) return problem(500, 'db_error', error.message);
      await auditLog(caller.userId, 'webhook.secret_rotated', 'webhook', id, { org_id: orgId }, req);
      return ok({ secret });
    }

    if (req.method === 'DELETE' && action === 'delete') {
      const id = url.searchParams.get('id');
      if (!id) return problem(400, 'bad_request', 'id required');
      const { error } = await sb.from('webhooks').delete().eq('id', id).eq('org_id', orgId);
      if (error) return problem(500, 'db_error', error.message);
      await auditLog(caller.userId, 'webhook.deleted', 'webhook', id, { org_id: orgId }, req);
      return ok({ deleted: true });
    }

    if (req.method === 'POST' && action === 'test') {
      const id = String(body?.id ?? '');
      if (!id) return problem(400, 'bad_request', 'id required');
      const { data: hook } = await sb.from('webhooks').select('id').eq('id', id).eq('org_id', orgId).maybeSingle();
      if (!hook) return problem(404, 'not_found', 'webhook not found');
      const svc = serviceClient();
      const { data, error } = await svc
        .from('webhook_deliveries')
        .insert({
          webhook_id: id,
          event: 'ping',
          payload: { test: true, at: new Date().toISOString(), org_id: orgId },
          status: 'pending',
        })
        .select('id')
        .single();
      if (error) return problem(500, 'db_error', error.message);
      await auditLog(caller.userId, 'webhook.tested', 'webhook', id, { org_id: orgId, delivery_id: data.id }, req);
      return ok({ delivery_id: data.id });
    }

    if (req.method === 'POST' && action === 'replay') {
      const deliveryId = String(body?.delivery_id ?? '');
      if (!deliveryId) return problem(400, 'bad_request', 'delivery_id required');
      const { data, error } = await sb.rpc('replay_webhook_delivery', { _delivery_id: deliveryId });
      if (error) return problem(500, 'db_error', error.message);
      await auditLog(caller.userId, 'webhook.replayed', 'webhook_delivery', deliveryId, { new_delivery_id: data, org_id: orgId }, req);
      return ok({ delivery_id: data });
    }

    return problem(400, 'bad_request', `Unknown action: ${action}`);
  } catch (err) {
    console.error('webhook_admin_error', err);
    return problem(500, 'internal_error', err instanceof Error ? err.message : 'Internal error');
  }
});
