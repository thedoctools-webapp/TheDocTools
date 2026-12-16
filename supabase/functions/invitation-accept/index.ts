// Public endpoint: accept an invitation using its raw token.
// The caller must be signed in; their auth email must match the invitation.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { callerClient, getCaller, problem, ok, auditLog, emitEvent, sha256Hex, serviceClient } from '../_shared/authz.ts';

const schema = z.object({ token: z.string().min(10).max(512) });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return problem(405, 'method_not_allowed', 'POST only');

  try {
    const caller = await getCaller(req);
    if (!caller) return problem(401, 'unauthenticated', 'sign in required');
    const body = await req.json().catch(() => ({}));
    const parsed = schema.safeParse(body);
    if (!parsed.success) return problem(400, 'invalid_input', JSON.stringify(parsed.error.flatten().fieldErrors));

    const hash = await sha256Hex(parsed.data.token);
    const svc = serviceClient();
    const { data: inv, error } = await svc.from('invitations').select('*').eq('token_hash', hash).maybeSingle();
    if (error) return problem(500, 'lookup_failed', error.message);
    if (!inv) return problem(404, 'not_found', 'invitation not found');
    if (inv.accepted_at) return problem(409, 'already_accepted', 'invitation already accepted');
    if (inv.revoked_at) return problem(410, 'revoked', 'invitation revoked');
    if (new Date(inv.expires_at).getTime() < Date.now()) return problem(410, 'expired', 'invitation expired');
    if (!caller.email || caller.email.toLowerCase() !== String(inv.email).toLowerCase()) {
      return problem(403, 'email_mismatch', 'signed-in email does not match the invitation');
    }

    // Ownership moves only through an owner's transfer, never through an invitation.
    if (String(inv.role) === 'owner') {
      return problem(409, 'owner_by_transfer_only', 'ownership cannot be granted by invitation');
    }

    // Add membership + mark accepted (service role since caller is not yet a member).
    await svc.from('org_memberships').upsert({
      org_id: inv.org_id,
      user_id: caller.userId,
      role: inv.role,
      invited_by: inv.invited_by,
      accepted_at: new Date().toISOString(),
    }, { onConflict: 'org_id,user_id' });

    if (inv.team_id) {
      await svc.from('team_members').upsert({
        team_id: inv.team_id,
        user_id: caller.userId,
        role: 'member',
      }, { onConflict: 'team_id,user_id' });
    }

    await svc.from('invitations').update({
      accepted_at: new Date().toISOString(),
      accepted_by: caller.userId,
    }).eq('id', inv.id);

    await auditLog(caller.userId, 'invitation.accepted', 'invitation', inv.id, { org_id: inv.org_id }, req);
    await emitEvent('invitation.accepted', { invitation_id: inv.id, org_id: inv.org_id, user_id: caller.userId });

    return ok({ ok: true, org_id: inv.org_id });
  } catch (err) {
    console.error('invitation-accept error', err);
    return problem(500, 'internal_error', err instanceof Error ? err.message : String(err));
  }
});
