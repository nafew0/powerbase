import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Emails for alerts. The database decides who gets which email and when
 * (alert_rules, claim_notification_emails); this sends what is waiting, twice a
 * minute. NOTIFICATION_EMAILS=false turns it off.
 */
const EVERY = 30_000;
export interface WaitingEmail { id: string; email: string; name: string; type: string; title: string; message: string | null; link: string | null }
interface Mailer {
  ready: () => boolean;
  allowed: (email: string) => boolean;
  send: (email: WaitingEmail) => Promise<boolean>;
}

export const emailsEnabled = (env: NodeJS.ProcessEnv): boolean => env.NOTIFICATION_EMAILS?.toLowerCase() !== 'false';

/** One pass. An email that fails goes back and is tried again, for two days. */
export async function sendWaitingEmails(db: SupabaseClient, mailer: Mailer, limit = 50): Promise<{ sent: number; failed: number }> {
  const result = { sent: 0, failed: 0 };
  if (!mailer.ready()) return result;
  const { data, error } = await db.rpc('claim_notification_emails', { p_limit: limit });
  if (error) throw new Error(error.message);
  for (const waiting of (data ?? []) as WaitingEmail[]) {
    if (!mailer.allowed(waiting.email)) continue;
    let ok = false;
    try { ok = await mailer.send(waiting); } catch (failure) { console.error('[Emails]', failure instanceof Error ? failure.message : 'failed'); }
    if (ok) result.sent++;
    else {
      result.failed++;
      await db.rpc('return_notification_email', { p_id: waiting.id });
    }
  }
  return result;
}

export function startNotificationEmails(db: SupabaseClient, mailer: Mailer, env: NodeJS.ProcessEnv): () => void {
  if (!emailsEnabled(env) || !mailer.ready()) return () => {};
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    void sendWaitingEmails(db, mailer).catch(error => console.error('[Emails]', error instanceof Error ? error.message : 'failed')).finally(() => { running = false; });
  }, EVERY);
  timer.unref();
  console.log('[Emails] Alert emails are on');
  return () => clearInterval(timer);
}
