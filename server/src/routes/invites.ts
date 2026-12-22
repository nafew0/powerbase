import { Router } from 'express';
import { createUserAuthClient, supabaseAdmin } from '../lib/supabase.js';
import { localMailAllowed, requireJoinAdmin } from './join.js';

export const invitesRouter = Router();
invitesRouter.use(requireJoinAdmin);

invitesRouter.post('/revoke', async (req, res) => {
  const { data, error } = await supabaseAdmin.from('invites')
    .update({ revoked_at: new Date().toISOString() }).eq('id', req.body?.id)
    .is('accepted_at', null).is('revoked_at', null).select('id').single();
  if (error || !data) return res.status(409).json({ error: 'This invitation is no longer open.' });
  return res.json({ ok: true });
});

invitesRouter.post('/', async (req, res) => {
  const { id } = req.body ?? {};
  let name = String(req.body?.name ?? '').trim();
  let email = String(req.body?.email ?? '').trim().toLowerCase();
  let leagues = req.body?.leagues;
  if (id) {
    const { data } = await supabaseAdmin.from('invites').select('name,email,league_ids')
      .eq('id', id).is('accepted_at', null).is('revoked_at', null).maybeSingle();
    if (!data) return res.status(409).json({ error: 'This invitation is no longer open.' });
    ({ name, email, league_ids: leagues } = data);
  }
  if (!name || name.length > 80 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
      !Array.isArray(leagues) || !leagues.length || !leagues.every(v => typeof v === 'string')) {
    return res.status(400).json({ error: 'Enter a name, email and at least one league.' });
  }
  if (!localMailAllowed(email)) return res.status(400).json({ error: 'Use an example.test address locally.' });
  const { data: valid } = await supabaseAdmin.from('groups').select('id').in('id', leagues).eq('is_private', false).eq('kind', 'league');
  if (valid?.length !== leagues.length) return res.status(400).json({ error: 'Select valid leagues.' });

  const { data: account, error: lookupError } = await supabaseAdmin.rpc('get_user_id_by_email', { user_email: email }).maybeSingle();
  if (lookupError) return res.status(503).json({ error: 'Could not check this address.' });
  if (account) {
    const { data: member } = await supabaseAdmin.from('profiles').select('member_status,is_banned')
      .eq('id', (account as { id: string }).id).single();
    if (!member || member.member_status === 'approved' || member.is_banned) {
      return res.status(409).json({ error: 'This account cannot be invited.' });
    }
  }
  const query = id
    ? supabaseAdmin.from('invites').update({
        sent_at: new Date().toISOString(), expires_at: new Date(Date.now() + 14 * 86400000).toISOString(),
      }).eq('id', id).is('accepted_at', null).is('revoked_at', null)
    : supabaseAdmin.from('invites').insert({ name, email, league_ids: leagues, invited_by: res.locals.adminId });
  const { error } = await query.select('id').single();
  if (error) return res.status(409).json({ error: 'Check for an existing invitation and use Resend.' });

  // Auth cannot invite an existing identity twice. A fresh email code proves
  // ownership on resend. Only claim_invite can grant the app membership.
  const result = account
    ? await createUserAuthClient().auth.signInWithOtp({ email, options: { shouldCreateUser: false } })
    : await supabaseAdmin.auth.admin.inviteUserByEmail(email, { data: { display_name: name } });
  return res.json({ sent: !result.error });
});
