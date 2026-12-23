import { supabase } from './client';
import { ENV } from './env';
import { sayError } from './errors';

export type ItemKind = 'post' | 'comment' | 'message' | 'member';
/** The codes the database accepts, in the web's words (src/features/moderation/api.ts). */
export const REASONS = [
    ['spam', 'Spam or advertising'], ['harassment', 'Harassment or hate'], ['inappropriate', 'Sexual or violent content'],
    ['scam', 'Scam or fraud'], ['private_info', 'Shares private information'], ['other', 'Something else'],
] as const;
export type ReasonCode = (typeof REASONS)[number][0];

type Reply = PromiseLike<{ error: { code?: string; message: string } | null }>;
async function run(call: Reply): Promise<void> {
    const { error } = await call;
    if (error) throw new Error(sayError(error, 'Check your connection and try again.'));
}

export const reportItem = (kind: ItemKind, id: string, reason: ReasonCode, note: string) => run(supabase.rpc('report_item', { p_kind: kind, p_target: id, p_reason: reason, p_note: note }));
export const blockMember = (id: string) => run(supabase.rpc('block_member', { p_member: id }));
export const unblockMember = (id: string) => run(supabase.rpc('unblock_member', { p_member: id }));

export interface Blocked { user_id: string; username: string; display_name: string; avatar_url: string | null }
export async function blockedMembers(): Promise<Blocked[]> {
    const { data, error } = await supabase.rpc('my_blocked_members');
    if (error) throw error;
    return data;
}

/** Whether an admin hid my own post. The feed leaves this out, and others never get a hidden post. */
export async function isHidden(postId: string): Promise<boolean> {
    const { data, error } = await supabase.from('posts').select('hidden_at').eq('id', postId).maybeSingle();
    if (error) throw error;
    return Boolean(data?.hidden_at);
}

export interface SiteLinks { email: string | null; terms: string | null; privacy: string | null }
/** Filled in by the team before launch (P11). What is empty is not shown. */
export async function siteLinks(): Promise<SiteLinks> {
    const { data, error } = await supabase.from('site_settings').select('key, value').in('key', ['support_email', 'terms_url', 'privacy_url']);
    if (error) throw error;
    const value = (key: string) => data.find(row => row.key === key)?.value?.trim() || null;
    const page = (key: string) => { const url = value(key); return url && /^https:\/\//i.test(url) ? url : null; };
    return { email: value('support_email'), terms: page('terms_url'), privacy: page('privacy_url') };
}

/** Deletes the signed-in account for good, through the server. */
export async function deleteAccount(): Promise<void> {
    const { data } = await supabase.auth.getSession();
    if (!data.session) throw new Error('Please sign in again.');
    const response = await fetch(`${ENV.apiUrl}/api/auth/account`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.session.access_token}` },
        body: JSON.stringify({ confirmation: 'DELETE' }),
    }).catch(() => { throw new Error('Check your connection and try again.'); });
    if (response.ok) return;
    const result = await response.json().catch(() => ({})) as { code?: string; error?: string };
    if (result.code === 'MFA_REQUIRED') throw new Error('Sign in with your authenticator code first, then delete your account.');
    throw new Error(result.error || 'Your account could not be deleted. Please try again.');
}
