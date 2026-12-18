// Security event ingest.
// Client (or server flows) POST { event, meta } with a valid bearer token.
// We write an audit_log row and fan the event out to every org the user
// belongs to via outbox_events so Wave C webhooks can subscribe.
//
// Accepted topics (canonical, matches admin UI catalog):
//   login.succeeded, login.failed, password.changed,
//   mfa.enabled, mfa.disabled, refresh.reuse_detected,
//   device.new, device.blocked, suspicious.activity,
//   impersonation.started, impersonation.ended
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { emitSecurityEvent } from '../_shared/authz.ts';
import { recordedAddress } from "../_shared/rate-limit-policy.ts";

const ALLOWED = new Set([
  'login.succeeded',
  'login.failed',
  'password.changed',
  'mfa.enabled',
  'mfa.disabled',
  'refresh.reuse_detected',
  'device.new',
  'device.blocked',
  'suspicious.activity',
  'impersonation.started',
  'impersonation.ended',
]);

// Legacy aliases we accept and normalize.
const ALIASES: Record<string, string> = {
  login: 'login.succeeded',
  login_success: 'login.succeeded',
  login_failed: 'login.failed',
  logout: 'login.succeeded', // no-op, still audited under this topic
  password_reset: 'password.changed',
  password_change: 'password.changed',
  mfa_enrolled: 'mfa.enabled',
  mfa_removed: 'mfa.disabled',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'content-type': 'application/json' },
  });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  try {
    const auth = req.headers.get('Authorization');
    if (!auth) return json({ error: 'unauthorized' }, 401);
    const svc = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: userData } = await svc.auth.getUser(auth.replace('Bearer ', ''));
    const user = userData.user;
    if (!user) return json({ error: 'unauthorized' }, 401);

    const { event, meta } = await req.json();
    if (!event || typeof event !== 'string') return json({ error: 'event required' }, 400);
    const topic = ALLOWED.has(event) ? event : ALIASES[event] ?? `auth.${event}`;
    const ip = recordedAddress(req.headers);
    const ua = req.headers.get('user-agent') ?? null;
    const enrichedMeta = { ...(meta ?? {}), ip, user_agent: ua };

    await svc.from('audit_logs').insert({
      actor_id: user.id,
      action: topic,
      entity_type: 'user',
      entity_id: user.id,
      diff: enrichedMeta,
      ip_address: ip,
      user_agent: ua,
    });

    if (ALLOWED.has(topic)) {
      await emitSecurityEvent(user.id, topic, enrichedMeta);
    }

    return json({ ok: true, topic });
  } catch (e) {
    console.error('auth_event_error', e);
    return json({ error: String(e) }, 500);
  }
});
