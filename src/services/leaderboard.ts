import { supabase } from './supabase';
import type { PointActivity, PointActionType } from '../types/database';
import type {
    LeaderboardRank,
    LeaderboardStats,
    UserRankInfo,
} from '../types';

/** Start of a period; 365 means all time. */
function startOf(periodDays: number): Date {
    if (periodDays >= 365) return new Date('2000-01-01T00:00:00Z');
    const start = new Date();
    start.setDate(start.getDate() - periodDays);
    return start;
}

/**
 * Get global leaderboard for a time period.
 *
 * Totals come from point_activities (P5's rules). Roost's leaderboard_entries
 * table is no longer written, so nothing here reads it.
 */
export async function getGlobalLeaderboard(
    periodDays: number = 30,
    limit: number = 100,
    offset: number = 0
): Promise<{ entries: LeaderboardRank[]; hasMore: boolean }> {
    const periodStart = startOf(periodDays);
    const periodStartISO = periodStart.toISOString();

    const { data, error } = await (supabase.rpc as any)('get_leaderboard_for_period', {
        p_group_id: null,
        p_period_start: periodStartISO,
        p_limit: limit + 1,
        p_offset: offset
    });

    if (error) throw error;

    const results = (data || []) as any[];
    const entries = results.map((entry: any, index: number) => ({
        id: entry.user_id,
        user_id: entry.user_id,
        group_id: null,
        total_points: entry.total_points,
        period_start: periodStart.toISOString().split('T')[0],
        period_end: new Date().toISOString().split('T')[0],
        rank: offset + index + 1,
        user: entry.user,
    })) as LeaderboardRank[];

    return {
        entries: entries.slice(0, limit),
        hasMore: entries.length > limit,
    };
}

/**
 * Get group-specific leaderboard
 */
export async function getGroupLeaderboard(
    groupId: string,
    periodDays: number = 30,
    limit: number = 100,
    offset: number = 0
): Promise<{ entries: LeaderboardRank[]; hasMore: boolean }> {
    const periodStart = startOf(periodDays);
    const periodStartISO = periodStart.toISOString();

    const { data, error } = await (supabase.rpc as any)('get_leaderboard_for_period', {
        p_group_id: groupId,
        p_period_start: periodStartISO,
        p_limit: limit + 1,
        p_offset: offset
    });

    if (error) throw error;

    const results = (data || []) as any[];
    const entries = results.map((entry: any, index: number) => ({
        id: entry.user_id,
        user_id: entry.user_id,
        group_id: groupId,
        total_points: entry.total_points,
        period_start: periodStart.toISOString().split('T')[0],
        period_end: new Date().toISOString().split('T')[0],
        rank: offset + index + 1,
        user: entry.user,
    })) as LeaderboardRank[];

    return {
        entries: entries.slice(0, limit),
        hasMore: entries.length > limit,
    };
}

/**
 * A member's all-time rank and points. Admins and moderators are not on the
 * boards, so they have none. (The period argument is kept for Roost's callers.)
 */
export async function getUserRank(
    userId: string,
    groupId?: string,
    _periodDays?: number
): Promise<UserRankInfo | null> {
    const { data, error } = await supabase.rpc('get_user_rank', {
        p_user_id: userId,
        p_group_id: groupId || null,
    } as any);

    if (error) throw error;
    if (!data || (data as any[]).length === 0) return null;

    const result = (data as any[])[0];
    return {
        rank: Number(result.rank),
        points: result.points || result.total_points,
        totalUsers: Number(result.total_users),
    };
}

/**
 * Get user's point activity history
 */
export async function getUserPointActivities(
    userId: string,
    limit: number = 50,
    offset: number = 0
): Promise<PointActivity[]> {
    const { data, error } = await supabase
        .from('point_activities')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(offset, offset + limit - 1);

    if (error) throw error;
    return data || [];
}

/**
 * Manual point adjustment (admin only)
 */
export async function adjustUserPoints(
    userId: string,
    points: number,
    description: string,
    groupId?: string
): Promise<void> {
    const { error } = await supabase.rpc('award_points', {
        p_user_id: userId,
        p_action_type: 'manual_adjustment' as PointActionType,
        p_points: points,
        p_group_id: groupId || null,
        p_description: description,
        p_reference_id: null,
    } as any);

    if (error) throw error;
}

/**
 * Get leaderboard statistics
 */
export async function getLeaderboardStats(groupId?: string): Promise<LeaderboardStats> {
    // Up to 100 members, the most one leaderboard call returns.
    const { entries } = groupId ? await getGroupLeaderboard(groupId, 365, 99) : await getGlobalLeaderboard(365, 99);
    const points = entries.map(entry => Number(entry.total_points) || 0);
    const totalPoints = points.reduce((sum, p) => sum + p, 0);
    const avgPoints = points.length > 0 ? totalPoints / points.length : 0;
    const maxPoints = Math.max(...points, 0);

    return {
        totalUsers: points.length,
        totalPoints,
        averagePoints: Math.round(avgPoints),
        highestPoints: maxPoints,
    };
}

/**
 * Get top users by points (helper for widgets)
 */
export async function getTopUsers(
    limit: number = 10,
    groupId?: string,
    periodDays: number = 30
): Promise<LeaderboardRank[]> {
    if (groupId) {
        const result = await getGroupLeaderboard(groupId, periodDays, limit);
        return result.entries;
    }
    const result = await getGlobalLeaderboard(periodDays, limit);
    return result.entries;
}

/**
 * Subscribe to leaderboard changes in real-time
 */
export function subscribeToLeaderboardChanges(
    groupId: string | null,
    callback: () => void
) {
    const channel = supabase
        .channel('leaderboard-updates')
        .on(
            'postgres_changes',
            {
                event: '*',
                schema: 'public',
                table: 'point_activities',
                filter: groupId ? `group_id=eq.${groupId}` : undefined,
            },
            callback
        )
        .subscribe();

    return channel;
}
