// TypeScript mirror of docs/REWARD_CONTRACT.md. The points engine (P5) writes
// these rows; the game screens (P1, P6) read them. Keep both files in step.

export const POINT_ACTIONS = {
    post_created: { points: 5, tier: 1 },
    streak_bonus: { points: null, tier: 1 }, // N = consecutive posting days before today
    comment_created: { points: 3, tier: 1 },
    first_comment_bonus: { points: 5, tier: 1 },
    manual_adjustment: { points: null, tier: null },
    points_reversed: { points: null, tier: null },
    points_restored: { points: null, tier: null },
} as const;

export type PointAction = keyof typeof POINT_ACTIONS;

export const ACHIEVEMENTS = {
    first_post: { tier: 3, weekly: false },
    first_comment: { tier: 3, weekly: false },
    first_saved_contact: { tier: 3, weekly: false },
    full_profile_unlocked: { tier: 3, weekly: false },
    checklist_complete: { tier: 4, weekly: false },
    week_one_target: { tier: 4, weekly: false },
    streak_7: { tier: 4, weekly: false },
    streak_14: { tier: 4, weekly: false },
    streak_30: { tier: 4, weekly: false },
    weekly_gold: { tier: 4, weekly: true },
    weekly_silver: { tier: 4, weekly: true },
    weekly_bronze: { tier: 4, weekly: true },
} as const;

export type AchievementKey = keyof typeof ACHIEVEMENTS;

export const CHECKLIST_STEPS = [
    'welcome_post_comment',
    'basic_listing',
    'intro_post',
    'three_comments',
    'first_saved_contact',
    'read_rules',
] as const;

export type ChecklistStep = (typeof CHECKLIST_STEPS)[number];

export type RewardTier = 1 | 2 | 3 | 4 | 5;

export interface PointActivityRow {
    id: string;
    user_id: string;
    group_id: string | null;
    action_type: PointAction;
    points: number;
    description: string | null;
    reference_id: string | null;
    created_at: string;
}

export interface AchievementRow {
    id: string;
    user_id: string;
    key: AchievementKey;
    period_start: string | null;
    metadata: { rank?: number; points?: number } & Record<string, unknown>;
    created_at: string;
}

export interface MemberStreakRow {
    user_id: string;
    current_streak: number;
    longest_streak: number;
    last_post_day: string | null;
    updated_at: string;
}

export interface ChecklistProgressRow {
    user_id: string;
    step_key: ChecklistStep;
    completed_at: string;
}

export interface LeaderboardRow {
    user_id: string;
    display_name: string;
    avatar_url: string | null;
    points: number;
    rank: number;
    /** On `leaderboard_weekly` only: the Monday of the current week. */
    week_start?: string;
}

/** `weekly_results(week_start)`: the top five of a closed week and the caller's own row. */
export interface WeeklyResultRow {
    week: string;
    user_id: string;
    display_name: string;
    avatar_url: string | null;
    points: number;
    rank: number;
    badge: 'gold' | 'silver' | 'bronze' | null;
    is_me: boolean;
}

/** `week_one_checks`: day 7, and day 14 for members with 25 points or fewer. */
export interface WeekOneCheckRow {
    user_id: string;
    check_day: 7 | 14;
    points: number;
    outcome: 'none' | 'warning' | 'almost' | 'target';
    needs_review: boolean;
    checked_at: string;
}

/** Streak bonus for a post on a given streak day (day 1 = 0, day 4 = 3), per Dylan's rule 7. */
export function streakBonus(consecutiveDaysBeforeToday: number): number {
    return Math.max(0, Math.floor(consecutiveDaysBeforeToday));
}
