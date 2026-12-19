import { Router } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { requireJoinAdmin } from './join.js';

export const qrRouter = Router();
qrRouter.use(requireJoinAdmin);
qrRouter.post('/', async (req, res) => {
  const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
  if (!label || label.length > 80) return res.status(400).json({ error: 'Enter a label of up to 80 characters.' });
  const { error } = await supabaseAdmin.from('qr_sources').insert({ label, created_by: res.locals.adminId });
  if (error) return res.status(400).json({ error: 'Could not create a QR source.' });
  return res.status(201).json({ ok: true });
});
