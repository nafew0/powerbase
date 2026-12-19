import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/services/supabase';
import { useRewardContext } from './RewardProvider';
import { ACHIEVEMENTS, type AchievementKey, type ChecklistStep } from './contract';
import type { Database } from '@/types/database';
import { ACHIEVEMENT_COPY, CHECKLIST_COPY } from './copy';

// The P5 tables (achievements, member_streaks, checklist_progress) are not in
// the generated types until Astra adds them, so these reads use a loose client.
type LooseClient = {
    from: (table: string) => {
        select: (columns: string) => {
            eq: (column: string, value: string) => PromiseLike<{ data: Array<Record<string, unknown>> | null; error: unknown }>;
        };
    };
};
const loose = supabase as unknown as LooseClient;

// Until P5 creates the reward tables, reading them only produces 404s in the
// console, so the reads and subscriptions wait for them. This switch checks
// itself: once P5 regenerates src/types/database.ts with all three tables,
// `false` no longer type-checks and the build asks for `true`
// (docs/REWARD_CONTRACT.md §7).
type RewardTablesExist = 'achievements' | 'member_streaks' | 'checklist_progress' extends keyof Database['public']['Tables'] ? true : false;
const REWARD_TABLES_READY: RewardTablesExist = false;

/**
 * Listens to the reward rows the points engine writes (docs/REWARD_CONTRACT.md)
 * and plays the matching tier. Each table has its own channel, so a table that
 * does not exist yet (before P5) cannot break the others.
 */
export function useRewards(userId: string | undefined): void {
    const { celebrate } = useRewardContext();
    const lastStreak = useRef<number | null>(null);

    useEffect(() => {
        if (!userId) return;
        const filter = `user_id=eq.${userId}`;

        const channels = [
            supabase
                .channel(`rewards-points-${userId}`)
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'point_activities', filter }, payload => {
                    const points = Number((payload.new as { points?: number }).points ?? 0);
                    if (points > 0) celebrate({ tier: 1, points });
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
                    const previous = lastStreak.current ?? 0;
                    lastStreak.current = next;
                    if (next > previous) celebrate({ tier: 2, streakDay: next });
                }),
            supabase
                .channel(`rewards-checklist-${userId}`)
                .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'checklist_progress', filter }, payload => {
                    const step = (payload.new as { step_key?: string }).step_key as ChecklistStep | undefined;
                    if (step && step in CHECKLIST_COPY) celebrate({ tier: 3, title: CHECKLIST_COPY[step], detail: 'Welcome checklist' });
                }),
        ];

        const active = REWARD_TABLES_READY ? channels : channels.slice(0, 1);
        active.forEach(channel => channel.subscribe());
        return () => {
            channels.forEach(channel => void supabase.removeChannel(channel));
        };
    }, [userId, celebrate]);
}

/**
 * The member's total points and current streak for the top bar. P6 replaces
 * this with the leaderboard views from docs/REWARD_CONTRACT.md §5.
 */
export function usePointsSummary(userId: string | undefined): { total: number | null; streak: number } {
    const [total, setTotal] = useState<number | null>(null);
    const [streak, setStreak] = useState(0);

    useEffect(() => {
        if (!userId) return;
        let cancelled = false;

        void (async () => {
            const { data } = await supabase.from('point_activities').select('points').eq('user_id', userId);
            if (!cancelled) setTotal((data ?? []).reduce((sum, row) => sum + (row.points ?? 0), 0));

            if (!REWARD_TABLES_READY) return;
            const streakResult = await loose.from('member_streaks').select('current_streak').eq('user_id', userId);
            const current = Number(streakResult.data?.[0]?.current_streak ?? 0);
            if (!cancelled && !streakResult.error) setStreak(current);
        })();

        return () => {
            cancelled = true;
        };
    }, [userId]);

    return { total, streak };
}
