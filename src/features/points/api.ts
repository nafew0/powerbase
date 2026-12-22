import { supabase } from '@/services/supabase';
import { cacheInvalidate } from '@/lib/cache';
import type { Tables } from '@/types';

// Reads and admin calls for points, reports and week one (P5). Every rule sits
// in the database; these only pass values on.

export type Person = Pick<Tables<'profiles'>, 'id' | 'username' | 'display_name' | 'avatar_url'>;
export type PointReport = Tables<'point_reports'> & { member: Person };
export type WeekOneCheck = Tables<'week_one_checks'> & {
    member: Person & Pick<Tables<'profiles'>, 'approved_at' | 'is_banned'>;
};
export type WeekOneAction = Tables<'week_one_actions'> & { admin: Pick<Person, 'display_name'> | null };
export type AdminLogRow = Tables<'points_admin_log'> & { admin: Pick<Person, 'display_name'> | null };
export type WeekOneDecision = 'kept' | 'contacted' | 'removed';

const PERSON = 'id, username, display_name, avatar_url';
export const HISTORY_PAGE = 30;

function unwrap<T>({ data, error }: { data: T; error: { message: string } | null }): NonNullable<T> {
    if (error) throw new Error(error.message);
    return data as NonNullable<T>;
}

export async function reportPoints(message: string): Promise<void> {
    const { error } = await supabase.rpc('report_points', { p_message: message });
    if (error) throw new Error(error.message);
}

/** The member's own reports, newest first, with the answers. */
export async function getMyReports(userId: string): Promise<Tables<'point_reports'>[]> {
    return unwrap(await supabase.from('point_reports').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(10));
}

export async function getReports(): Promise<{ open: PointReport[]; answered: PointReport[] }> {
    const select = `*, member:profiles!user_id(${PERSON})`;
    const [open, answered] = await Promise.all([
        supabase.from('point_reports').select(select).is('answered_at', null).order('created_at'),
        supabase.from('point_reports').select(select).not('answered_at', 'is', null).order('answered_at', { ascending: false }).limit(20),
    ]);
    return { open: unwrap(open) as PointReport[], answered: unwrap(answered) as PointReport[] };
}

export async function answerReport(id: string, answer: string): Promise<void> {
    const { error } = await supabase.rpc('admin_answer_points_report', { p_report: id, p_answer: answer });
    if (error) throw new Error(error.message);
}

export async function searchMembers(term: string): Promise<Person[]> {
    return unwrap(await supabase.rpc('search_users', { p_search_term: term }));
}

export async function getMember(id: string) {
    const [person, totals, log] = await Promise.all([
        supabase.from('profiles').select(PERSON).eq('id', id).single(),
        supabase.rpc('admin_member_points', { p_user: id }).single(),
        supabase.from('points_admin_log').select('*, admin:profiles!admin_id(display_name)').eq('user_id', id)
            .order('created_at', { ascending: false }).limit(20),
    ]);
    return { person: unwrap(person) as Person, totals: unwrap(totals), log: unwrap(log) as AdminLogRow[] };
}

export async function getHistory(id: string, from = 0, count = HISTORY_PAGE): Promise<Tables<'point_activities'>[]> {
    return unwrap(await supabase.from('point_activities').select('*').eq('user_id', id)
        .order('created_at', { ascending: false }).order('id').range(from, from + count - 1));
}

export async function adjustPoints(id: string, points: number, reason: string): Promise<void> {
    const { error } = await supabase.rpc('admin_adjust_points', { p_user: id, p_points: points, p_reason: reason });
    if (error) throw new Error(error.message);
}

export async function restoreStreak(id: string, reason: string): Promise<number> {
    return unwrap(await supabase.rpc('admin_restore_streak', { p_user: id, p_reason: reason }));
}

export async function getWeekOne(): Promise<{ checks: WeekOneCheck[]; actions: WeekOneAction[] }> {
    const [checks, actions] = await Promise.all([
        supabase.from('week_one_checks').select(`*, member:profiles!user_id(${PERSON}, approved_at, is_banned)`)
            .order('checked_at', { ascending: false }).order('check_day', { ascending: false }).limit(400),
        supabase.from('week_one_actions').select('*, admin:profiles!admin_id(display_name)').order('created_at', { ascending: false }).limit(400),
    ]);
    return { checks: unwrap(checks) as WeekOneCheck[], actions: unwrap(actions) as WeekOneAction[] };
}

export async function decideWeekOne(id: string, action: WeekOneDecision, note: string): Promise<void> {
    const { error } = await supabase.rpc('admin_week_one_action', { p_user: id, p_action: action, p_note: note });
    if (error) throw new Error(error.message);
}

export async function setWelcomePost(postId: string, on: boolean): Promise<void> {
    const { error } = await supabase.rpc('set_welcome_post', { p_post: postId, p_on: on });
    if (error) throw new Error(error.message);
    cacheInvalidate('posts:');
}
