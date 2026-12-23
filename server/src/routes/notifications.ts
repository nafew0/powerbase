import crypto from 'crypto';
import { Router, Request, Response } from 'express';
import { supabaseAdmin } from '../lib/supabase.js';
import { emailService } from '../services/email.js';
import { sendWaitingEmails, type WaitingEmail } from '../services/notification-emails.js';
import { localMailAllowed } from './join.js';

const router = Router();

/** Sends one alert as an email. On a local stack only example.test addresses get mail. */
export const alertMailer = {
    ready: () => emailService.ready,
    allowed: localMailAllowed,
    send: (waiting: WaitingEmail) => emailService.sendAlert(waiting),
};

/**
 * Send waiting emails now. The server does this by itself (services/notification-emails.ts);
 * the route stays for a host that runs its own schedule.
 * POST /api/notifications/process-emails
 */
router.post('/process-emails', async (req: Request, res: Response) => {
    const digest = (value: unknown) => crypto.createHash('sha256').update(String(value)).digest();
    const expectedKey = process.env.NOTIFICATIONS_API_KEY;
    if (!expectedKey || !crypto.timingSafeEqual(digest(req.headers['x-api-key']), digest(expectedKey))) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const result = await sendWaitingEmails(supabaseAdmin, alertMailer, parseInt(req.query.batch_size as string) || 50);
        return res.json({ processed: result.sent + result.failed, ...result });
    } catch (err) {
        console.error('Error in process-emails endpoint:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
});

/**
 * Get notification email processing status (for admin monitoring)
 * GET /api/notifications/status
 */
router.get('/status', async (req: Request, res: Response) => {
    // Verify authorization (Bearer token from Supabase)
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const token = authHeader.substring(7);

    try {
        // Verify the token and check if user is admin
        const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

        if (authError || !user) {
            return res.status(401).json({ error: 'Invalid token' });
        }

        // Check if user is admin
        const { data: profile, error: profileError } = await supabaseAdmin
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .single();

        if (profileError || !profile || !['admin', 'superadmin'].includes(profile.role)) {
            return res.status(403).json({ error: 'Admin access required' });
        }

        // Get pending email count
        const { count: pendingCount } = await supabaseAdmin
            .from('notifications')
            .select('*', { count: 'exact', head: true })
            .eq('email_pending', true);

        // Get sent emails in last 24 hours
        const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { count: sentCount } = await supabaseAdmin
            .from('notifications')
            .select('*', { count: 'exact', head: true })
            .eq('email_pending', false)
            .not('email_sent_at', 'is', null)
            .gte('email_sent_at', yesterday);

        return res.json({
            pending_emails: pendingCount || 0,
            sent_last_24h: sentCount || 0,
        });
    } catch (err) {
        console.error('Error in notifications status endpoint:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
});

export const notificationsRouter = router;
