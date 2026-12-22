import { cacheInvalidate } from '@/lib/cache';
import { supabase } from '@/services/supabase';
import type { Tables } from '@/types';

export type ItemKind = 'post' | 'comment' | 'message' | 'member';
export type Decision = 'dismiss' | 'hide' | 'restore' | 'warn' | 'remove';
export type LogAction = 'dismissed' | 'hidden' | 'restored' | 'warned' | 'removed' | 'suspended' | 'readmitted';

export const REASONS = [
    { value: 'spam', label: 'Spam or advertising' },
    { value: 'harassment', label: 'Harassment or hate' },
    { value: 'inappropriate', label: 'Sexual or violent content' },
    { value: 'scam', label: 'Scam or fraud' },
    { value: 'private_info', label: 'Shares private information' },
    { value: 'other', label: 'Something else' },
] as const;
export type ReasonCode = typeof REASONS[number]['value'];
export const reasonLabel = (code: string) => REASONS.find(reason => reason.value === code)?.label ?? 'Something else';

export const KIND_LABEL: Record<ItemKind, string> = { post: 'Post', comment: 'Comment', message: 'Chat message', member: 'Member' };
export const LOG_LABEL: Record<LogAction, string> = {
    dismissed: 'Report dismissed', hidden: 'Hidden', restored: 'Shown again', warned: 'Warned',
    removed: 'Removed', suspended: 'Suspended', readmitted: 'Let back in',
};

export { FORMER_MEMBER, isFormerMember, isStaffRole } from './people';

export interface ReportPerson { id: string; username: string; display_name: string; avatar_url: string | null }
export interface ReportedItem {
    kind: ItemKind;
    target_id: string;
    is_open: boolean;
    reports: number;
    newest: string;
    about_me: boolean;
    link: string | null;
    state: 'visible' | 'edited' | 'hidden' | 'deleted';
    member: (ReportPerson & { role: string; removed: boolean; warnings: number; hidden: number }) | null;
    snapshot: {
        title?: string | null; content?: string | null; where?: string | null; written_at?: string; photos?: string[]; avatar_url?: string | null;
        context?: { content: string; at: string; from_reporter: boolean; reported: boolean }[] | null;
    };
    by: { reason: ReasonCode; note: string | null; at: string; status: string; reporter: { username: string; display_name: string } | null }[];
    decisions: { action: LogAction; reason: string; at: string; admin: string | null }[];
}
export interface LogRow {
    id: string; action: LogAction; reason: string; kind: ItemKind | null; at: string; link: string | null; admin: string | null; member: ReportPerson | null;
}

/** What the database says is already a sentence for the reader. A lost connection is not. */
function fail(error: { message: string; code?: string }): never {
    throw new Error(error.code ? error.message : 'Check your connection and try again.');
}

export async function reportItem(kind: ItemKind, id: string, reason: ReasonCode, note: string) {
    const { error } = await supabase.rpc('report_item', { p_kind: kind, p_target: id, p_reason: reason, p_note: note });
    if (error) fail(error);
}

const PEOPLE_CHANGED = 'powerbase:people-changed';
/** Someone was blocked or unblocked: lists that may show them read again. */
export function onPeopleChanged(listener: (memberId: string) => void) {
    const handle = (event: Event) => listener((event as CustomEvent<string>).detail);
    window.addEventListener(PEOPLE_CHANGED, handle);
    return () => window.removeEventListener(PEOPLE_CHANGED, handle);
}
function peopleChanged(memberId: string) {
    ['posts:', 'post:', 'comments:'].forEach(cacheInvalidate);
    window.dispatchEvent(new CustomEvent(PEOPLE_CHANGED, { detail: memberId }));
}

export async function blockMember(memberId: string) {
    const { error } = await supabase.rpc('block_member', { p_member: memberId });
    if (error) fail(error);
    peopleChanged(memberId);
}
export async function unblockMember(memberId: string) {
    const { error } = await supabase.rpc('unblock_member', { p_member: memberId });
    if (error) fail(error);
    peopleChanged(memberId);
}
export async function getBlockedMembers() {
    const { data, error } = await supabase.rpc('my_blocked_members');
    if (error) fail(error);
    return data;
}

export async function decide(kind: ItemKind, id: string, action: Decision, reason: string) {
    const { error } = await supabase.rpc('moderate_item', { p_kind: kind, p_target: id, p_action: action, p_reason: reason });
    if (error) fail(error);
    ['posts:', 'post:', 'comments:'].forEach(cacheInvalidate);
}

export const REPORTS_PAGE = 20;
export async function getReportedItems(state: 'open' | 'closed', offset = 0) {
    const { data, error } = await supabase.rpc('admin_reports', { p_state: state, p_limit: REPORTS_PAGE, p_offset: offset });
    if (error) fail(error);
    return data as unknown as { total: number; open: number; rows: ReportedItem[] };
}
export const LOG_PAGE = 30;
export async function getModerationLog(memberId?: string, offset = 0) {
    const { data, error } = await supabase.rpc('admin_moderation_log', { p_member: memberId, p_limit: LOG_PAGE, p_offset: offset });
    if (error) fail(error);
    return data as unknown as { total: number; rows: LogRow[] };
}

export async function getBlockedWords(): Promise<Pick<Tables<'blocked_words'>, 'word'>[]> {
    const { data, error } = await supabase.from('blocked_words').select('word').order('word');
    if (error) fail(error);
    return data;
}
export async function addBlockedWord(word: string) {
    const { error } = await supabase.from('blocked_words').insert({ word });
    if (error?.code === '23505') throw new Error('This word is already on the list.');
    if (error?.code === '23514') throw new Error('Use 2 to 40 characters, starting and ending with a letter or number.');
    if (error) fail(error);
}
export async function removeBlockedWord(word: string) {
    const { error } = await supabase.from('blocked_words').delete().eq('word', word);
    if (error) fail(error);
}
