import { Router } from 'express';
import { bucketName, s3Client } from '../lib/storage.js';
import { supabaseAdmin } from '../lib/supabase.js';
import { deleteWaitingFiles } from '../services/file-deletions.js';

export const accountRouter = Router();

function bearerToken(value?: string): string | null {
  if (!value?.startsWith('Bearer ')) return null;
  return value.slice(7).trim() || null;
}

accountRouter.get('/mfa/status', async (req, res) => {
  const token = bearerToken(req.headers.authorization);
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: 'Invalid or expired session' });

  const enabled = Boolean(data.user.factors?.some((factor) => factor.factor_type === 'totp' && factor.status === 'verified'));
  const { error: updateError } = await supabaseAdmin
    .from('profiles')
    .update({ two_factor_enabled: enabled })
    .eq('id', data.user.id)
    // Only when it changed: a write here waits for, and holds up, the member's other updates.
    .not('two_factor_enabled', 'is', enabled);

  if (updateError) {
    console.error('Failed to synchronize MFA status:', updateError);
    return res.status(500).json({ error: 'Could not synchronize two-factor status' });
  }

  return res.json({ enabled });
});

accountRouter.delete('/account', async (req, res) => {
  const token = bearerToken(req.headers.authorization);
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  if (req.body?.confirmation !== 'DELETE') {
    return res.status(400).json({ error: 'Type DELETE to confirm account deletion' });
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return res.status(401).json({ error: 'Invalid or expired session' });

  // One transaction: posts and comments go to "Former member", everything else goes.
  const { error: deleteError } = await supabaseAdmin.rpc('delete_member_account', { p_user: data.user.id });
  if (deleteError) {
    console.error('Account deletion failed:', deleteError);
    const forTheOwner = deleteError.message.startsWith('You are the only owner');
    return res.status(forTheOwner ? 409 : 500).json({ error: forTheOwner ? `${deleteError.message}.` : 'The account could not be deleted. Please try again.' });
  }
  // The account is gone either way. What storage does not delete now is tried again later.
  await deleteWaitingFiles(supabaseAdmin, s3Client, bucketName).catch(error => console.error('[Files]', error));

  return res.status(204).send();
});
