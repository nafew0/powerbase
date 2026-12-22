import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/services/supabase';
import { useRewardContext } from './RewardProvider';
import { ACHIEVEMENTS, POINT_ACTIONS, type AchievementKey, type ChecklistStep, type PointAction } from './contract';
import type { Database } from '@/types/database';
import { ACHIEVEMENT_COPY, CHECKLIST_COPY } from './copy';

// P5 created the reward tables, so the switch is on (docs/REWARD_CONTRACT.md §7).
// It checks itself: if the generated types ever lose one of the three tables,
// `true` no longer type-checks.
type RewardTablesExist = 'achievements' | 'member_streaks' | 'checklist_progress' extends keyof Database['public']['Tables'] ? true : false;
const REWARD_TABLES_READY: RewardTablesExist = true;

/**
 * Listens to the reward rows the points engine writes (docs/REWARD_CONTRACT.md)
 * and plays the matching tier. Each table has its own channel, so a problem with
 * one cannot break the others.
 */
export function useRewards(userId: string | undefined): void {
    const { celebrate } = useRewardContext();
    const lastStreak = useRef<number | null>(null);

    useEffect(() => {
        if (!userId) return;
        const filter = `user_id=eq.${userId}`;
        let active = true;

        // Know the streak before listening, so a lower number after a deleted
        // post, or an unchanged one, is never announced as a longer streak.
        lastStreak.current = null;
        if (REWARD_TABLES_READY) {
            void supabase.from('member_streaks').select('current_streak').eq('user_id', userId).maybeSingle().then(({ data, error }) => {
                if (active && !error && lastStreak.current === null) lastStreak.current = data?.current_streak ?? 0;
            });
        }

        const channels = [
            supabase
                .channel(`rewards-points-${userId}`)
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'point_activities', filter }, payload => {
                    const row = payload.new as { points?: number; action_type?: PointAction };
                    const points = Number(row.points ?? 0);
                    // Adjustments and restored points are history, not a reward moment.
                    if (points > 0 && row.action_type && POINT_ACTIONS[row.action_type]?.tier === 1) celebrate({ tier: 1, points });
                }),
            supabase
                .channel(`rewards-achievements-${userId}`)
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'achievements', filter }, payload => {
                    const key = (payload.new as { key?: string }).key as AchievementKey | undefined;
                    if (!key || !(key in ACHIEVEMENTS)) return;
                    const copy = ACHIEVEMENT_COPY[key];
                    if (ACHIEVEMENTS[key].tier === 3) {
                        celebrate({ tier: 3, title: copy.title, detail: copy.detail });
                    } else {
                        celebrate({ tier: 4, badge: copy.badge, title: copy.title, detail: copy.detail });
                    }
                }),
            supabase
                .channel(`rewards-streak-${userId}`)
                .on('postgres_changes', { event: '*', schema: 'public', table: 'member_streaks', filter }, payload => {
                    const next = Number((payload.new as { current_streak?: number }).current_streak ?? 0);
                    const previous = lastStreak.current;
                    lastStreak.current = next;
                    if (previous !== null && next > previous) celebrate({ tier: 2, streakDay: next });
                }),
            supabase
                .channel(`rewards-checklist-${userId}`)
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'checklist_progress', filter }, payload => {
                    const step = (payload.new as { step_key?: string }).step_key as ChecklistStep | undefined;
                    if (step && step in CHECKLIST_COPY) celebrate({ tier: 3, title: CHECKLIST_COPY[step], detail: 'Welcome checklist' });
                }),
        ];

        (REWARD_TABLES_READY ? channels : channels.slice(0, 1)).forEach(channel => channel.subscribe());
        return () => {
            active = false;
            channels.forEach(channel => void supabase.removeChannel(channel));
        };
    }, [userId, celebrate]);
}

/**
 * The member's total points and current streak for the top bar. The total is
 * read once and grows with the coins that land; the streak is read again each
 * time it grows. P6 replaces this with the leaderboard views from
 * docs/REWARD_CONTRACT.md §5.
 */
export function usePointsSummary(userId: string | undefined): { total: number | null; streak: number } {
    const { streakFlare } = useRewardContext();
    const [total, setTotal] = useState<number | null>(null);
    const [streak, setStreak] = useState(0);

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;
        void supabase.rpc('my_points').single().then(({ data, error }) => {
            if (!cancelled && !error) setTotal(data.total);
        });
        return () => {
            cancelled = true;
        };
    }, [userId]);

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;
        void supabase.from('member_streaks').select('current_streak').eq('user_id', userId).maybeSingle().then(({ data, error }) => {
            if (!cancelled && !error) setStreak(data?.current_streak ?? 0);
        });
        return () => {
            cancelled = true;
        };
    }, [userId, streakFlare]);

    return { total, streak };
}
