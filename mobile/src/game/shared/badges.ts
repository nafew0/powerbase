// Copied from src/features/me/badges.ts by scripts/sync-game.mjs. Change it there.
import { ACHIEVEMENTS, type AchievementKey } from './contract.ts';
import type { Tables } from './tables.ts';

type Achievement = Pick<Tables<'achievements'>, 'key' | 'period_start' | 'created_at'>;
export interface ShelfItem { key: AchievementKey; count: number; latest: Achievement | null }

const ORDER: AchievementKey[] = [
    'weekly_gold', 'weekly_silver', 'weekly_bronze', 'streak_30', 'streak_14', 'streak_7',
    'week_one_target', 'checklist_complete', 'full_profile_unlocked', 'first_saved_contact', 'first_comment', 'first_post',
];

/** Earned badges in order of weight, then up to three to go for: never one that can no longer be won. */
export function shelf(rows: Achievement[], inWeekOne: boolean): ShelfItem[] {
    const of = (key: AchievementKey) => rows.filter(row => row.key === key);
    const earned = ORDER.filter(key => key in ACHIEVEMENTS && of(key).length)
        .map(key => ({ key, count: of(key).length, latest: of(key).reduce((a, b) => ((b.period_start ?? b.created_at) > (a.period_start ?? a.created_at) ? b : a)) }));
    const missing = (keys: AchievementKey[]) => keys.find(key => !of(key).length);
    const goals = [
        inWeekOne ? missing(['week_one_target']) : undefined,
        missing(['checklist_complete']),
        missing(['streak_7', 'streak_14', 'streak_30']),
        missing(['weekly_bronze', 'weekly_silver', 'weekly_gold']),
    ].filter((key): key is AchievementKey => Boolean(key)).slice(0, 3);
    return [...earned, ...goals.map(key => ({ key, count: 0, latest: null }))];
}
