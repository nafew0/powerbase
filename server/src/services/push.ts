import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Sends phone notifications through Expo (docs/MOBILE_PLAN.md §7). The database
 * decides what is pushed and to whom (push_rules, push_muted, claim_push_jobs);
 * this empties its queue every few seconds. Off unless PUSH_ENABLED is "true".
 */
const EVERY = 5_000;
const RECEIPTS_EVERY = 5 * 60_000;
const RECEIPT_AGE = 15 * 60_000;
const MAX_MESSAGES = 100; // Expo's limit for one request
const MAX_RECEIPTS = 1000;

interface Job { id: number; title: string; body: string | null; link: string | null; tokens: string[]; badge: number }
interface Ticket { status: 'ok' | 'error'; id?: string; message?: string; details?: { error?: string } }
type Send = typeof fetch;

export const pushEnabled = (env: NodeJS.ProcessEnv): boolean => env.PUSH_ENABLED?.toLowerCase() === 'true';

const chunks = <T>(items: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

async function ask<T>(send: Send, env: NodeJS.ProcessEnv, path: string, body: unknown): Promise<T> {
  const response = await send(`${env.EXPO_PUSH_URL || 'https://exp.host/--/api/v2/push'}/${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` } : {}),
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`Expo answered ${response.status}`);
  return ((await response.json()) as { data: T }).data;
}

const must = <T extends { error: { message: string } | null }>(result: T): T => {
  if (result.error) throw new Error(result.error.message);
  return result;
};

/** One pass over the queue. A job that fails stays queued and is tried again later. */
export async function sendPushes(db: SupabaseClient, env: NodeJS.ProcessEnv, send: Send = fetch): Promise<number> {
  const { data } = must(await db.rpc('claim_push_jobs', { p_limit: 50 }));
  const jobs = (data ?? []) as Job[];
  if (!jobs.length) return 0;
  const messages = jobs.flatMap(job => job.tokens.map(to => ({
    job: job.id,
    message: { to, title: job.title, ...(job.body ? { body: job.body } : {}), data: { link: job.link }, badge: job.badge, sound: 'default', priority: 'high', channelId: 'default' },
  })));
  const failed = new Set<number>();
  const tickets: { id: string; token: string }[] = [];
  const gone = new Set<string>();
  for (const part of chunks(messages, MAX_MESSAGES)) {
    try {
      const answers = await ask<Ticket[]>(send, env, 'send', part.map(item => item.message));
      part.forEach((item, i) => {
        const answer = answers[i];
        if (answer?.status === 'ok' && answer.id) tickets.push({ id: answer.id, token: item.message.to });
        else if (answer?.details?.error === 'DeviceNotRegistered') gone.add(item.message.to);
        else console.error('[Push] Not accepted:', answer?.details?.error ?? answer?.message ?? 'no answer');
      });
    } catch (error) {
      part.forEach(item => failed.add(item.job));
      console.error('[Push] Will try again:', error instanceof Error ? error.message : 'request failed');
    }
  }
  const done = jobs.map(job => job.id).filter(id => !failed.has(id));
  if (done.length) must(await db.from('push_jobs').update({ done_at: new Date().toISOString() }).in('id', done));
  if (tickets.length) must(await db.from('push_tickets').upsert(tickets));
  if (gone.size) must(await db.from('device_tokens').delete().in('token', [...gone]));
  return done.length;
}

/** Expo's second answer, after about 15 minutes. It names phones that removed the app. */
export async function checkReceipts(db: SupabaseClient, env: NodeJS.ProcessEnv, send: Send = fetch, now = Date.now()): Promise<void> {
  // Expo forgets receipts after a day, so older tickets have no answer left to read.
  must(await db.from('push_tickets').delete().lt('created_at', new Date(now - 24 * 60 * 60_000).toISOString()));
  const { data } = must(await db.from('push_tickets').select('id, token').lte('created_at', new Date(now - RECEIPT_AGE).toISOString()).order('created_at').limit(MAX_RECEIPTS));
  const tickets = (data ?? []) as { id: string; token: string }[];
  if (!tickets.length) return;
  const receipts = await ask<Record<string, Ticket>>(send, env, 'getReceipts', { ids: tickets.map(ticket => ticket.id) });
  const answered = tickets.filter(ticket => receipts[ticket.id]);
  const gone = answered.filter(ticket => receipts[ticket.id].details?.error === 'DeviceNotRegistered').map(ticket => ticket.token);
  for (const ticket of answered) {
    const receipt = receipts[ticket.id];
    if (receipt.status === 'error' && receipt.details?.error !== 'DeviceNotRegistered') console.error('[Push] Not delivered:', receipt.details?.error ?? receipt.message);
  }
  if (gone.length) must(await db.from('device_tokens').delete().in('token', gone));
  for (const part of chunks(answered.map(ticket => ticket.id), 200)) must(await db.from('push_tickets').delete().in('id', part));
}

export function startPush(db: SupabaseClient, env: NodeJS.ProcessEnv): () => void {
  if (!pushEnabled(env)) return () => {};
  const loop = (job: () => Promise<unknown>) => {
    let running = false;
    return async () => {
      if (running) return;
      running = true;
      try { await job(); } catch (error) { console.error('[Push]', error instanceof Error ? error.message : 'failed'); } finally { running = false; }
    };
  };
  const queue = setInterval(loop(() => sendPushes(db, env)), EVERY);
  const receipts = setInterval(loop(() => checkReceipts(db, env)), RECEIPTS_EVERY);
  queue.unref();
  receipts.unref();
  console.log('[Push] Phone notifications are on');
  return () => { clearInterval(queue); clearInterval(receipts); };
}
