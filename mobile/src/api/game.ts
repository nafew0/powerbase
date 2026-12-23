import { supabase } from './client';
import type { BoardRow, GameState, WaitingReward, WeeklyResultRow } from '@/game/shared/contract';
import type { Tables } from '@/game/shared/tables';

// docs/REWARD_CONTRACT.md §8. Every rule sits in the database.

export async function readGame(): Promise<GameState | null> {
    const { data, error } = await supabase.rpc('my_game');
    if (error) throw error;
    return data as unknown as GameState | null;
}

/** Takes the rewards that wait. Each one is handed out once, on one screen. */
export async function claimRewards(): Promise<GameState & { rewards: WaitingReward[] }> {
    const { data, error } = await supabase.rpc('claim_rewards');
    if (error) throw error;
    return data as unknown as GameState & { rewards: WaitingReward[] };
}

/** The top five and my own row of a closed week; the latest one without a date. */
export async function weekResults(week?: string): Promise<WeeklyResultRow[]> {
    const { data, error } = await supabase.rpc('weekly_results', week ? { week_start: week } : {});
    if (error) throw error;
    return data as WeeklyResultRow[];
}

/** True for the first screen that asks, on any device. */
export async function claimCeremony(week: string): Promise<boolean> {
    const { data } = await supabase.rpc('claim_ceremony', { p_week: week });
    return data === true;
}

export type Period = 'week' | 'all';
export async function readBoard(period: Period, group?: string, limit = 100): Promise<BoardRow[]> {
    const { data, error } = await supabase.rpc('game_board', { p_period: period, p_group: group, p_limit: limit });
    if (error) throw error;
    return data as BoardRow[];
}

export const HISTORY_PAGE = 30;
export async function pointHistory(userId: string, from = 0): Promise<Tables<'point_activities'>[]> {
    const { data, error } = await supabase.from('point_activities').select('*').eq('user_id', userId)
        .order('created_at', { ascending: false }).order('id').range(from, from + HISTORY_PAGE - 1);
    if (error) throw error;
    return data;
}

export async function myAchievements(userId: string): Promise<Pick<Tables<'achievements'>, 'key' | 'period_start' | 'created_at'>[]> {
    const { data, error } = await supabase.from('achievements').select('key, period_start, created_at').eq('user_id', userId);
    if (error) throw error;
    return data;
}

export async function myReports(userId: string): Promise<Tables<'point_reports'>[]> {
    const { data, error } = await supabase.from('point_reports').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(10);
    if (error) throw error;
    return data;
}

export async function reportPoints(message: string): Promise<void> {
    const { error } = await supabase.rpc('report_points', { p_message: message });
    if (error) throw new Error(error.code === 'P0001' ? `${error.message}.` : 'Your message was not sent. Check your connection and try again.');
}

/** The rules from the Library, and when I finished them. */
export async function communityRules(): Promise<{ title: string; body: string; readAt: string | null }> {
    const [guide, read] = await Promise.all([
        supabase.from('library_guides').select('title, body').eq('slug', 'rules').maybeSingle(),
        supabase.rpc('rules_read_at'),
    ]);
    if (guide.error) throw guide.error;
    if (!guide.data) throw new Error('There are no rules yet.');
    return { ...guide.data, readAt: read.data ?? null };
}

export async function rulesReadAt(): Promise<string | null> {
    const { data, error } = await supabase.rpc('rules_read_at');
    if (error) throw error;
    return data ?? null;
}

export async function markRulesRead(): Promise<void> {
    const { error } = await supabase.rpc('mark_rules_read');
    if (error) throw error;
}

export interface GuideCard { id: string; slug: string; title: string; summary: string; minutes: number }
/** What I may read, in order. Applicants get only the guides meant for them. */
export async function guides(): Promise<GuideCard[]> {
    const { data, error } = await supabase.from('library_guides').select('id, slug, title, summary, minutes').not('published_at', 'is', null).order('position');
    if (error) throw error;
    return data as GuideCard[];
}
export async function guideBody(slug: string): Promise<string | null> {
    const { data, error } = await supabase.from('library_guides').select('body').eq('slug', slug).maybeSingle();
    if (error) throw error;
    return data?.body ?? null;
}
