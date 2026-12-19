import { Router, type RequestHandler } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { emailService } from '../services/email.js';

// enforceAccountStatus sets this only after checking the token, role, ban and MFA.
export const requireJoinAdmin: RequestHandler = (_req, res, next) => {
  if (!res.locals.adminId) return res.status(403).json({ error: 'Administrator access required.' });
  next();
};

export function localMailAllowed(email: string) {
  return !['localhost', '127.0.0.1'].includes(new URL(process.env.SUPABASE_URL!).hostname)
    || email.endsWith('@example.test');
}

export const joinRouter = Router();
joinRouter.use(requireJoinAdmin);
joinRouter.post('/review', async (req, res) => {
  const { userId, approve, reason = '' } = req.body ?? {};
  if (typeof userId !== 'string' || typeof approve !== 'boolean' || typeof reason !== 'string' || reason.length > 500) {
    return res.status(400).json({ error: 'Invalid application decision.' });
  }
  const { data: email, error } = await supabaseAdmin.rpc('review_application', {
    p_actor: res.locals.adminId, p_user: userId, p_approve: approve, p_reason: reason.trim(),
  });
  if (error) return res.status(409).json({ error: 'Could not review this application. Refresh the queue.' });
  const sent = localMailAllowed(email) && await emailService.sendApplicationDecision(email, approve, reason.trim());
  return res.json({ sent });
});
