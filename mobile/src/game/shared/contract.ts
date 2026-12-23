// Copied from src/game/contract.ts by scripts/sync-game.mjs. Change it there.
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

/** One row of `reward_inbox`, as `claim_rewards()` hands it out. */
export interface WaitingReward {
    kind: 'points' | 'streak' | 'achievement' | 'step' | 'milestone';
    /** The action type, achievement key, step key, or a milestone's title. */
    key: string;
    points: number;
    details: { day?: number; rank?: number; points?: number; week?: string; detail?: string };
    /** Seconds since it was earned. */
    age: number;
}

/** `my_game()`: the member's own numbers in one read. */
export interface GameState {
    total: number;
    this_week: number;
    /** The part of the totals whose coins have not been played yet. */
    waiting: number;
    /** False for admins and moderators: they earn points but are on no board. */
    competes: boolean;
    /** Place on this week's board; null without points this week. */
    rank: number | null;
    players: number;
    week_ends_at: string;
    streak: { current: number; longest: number; posted_today: boolean };
    steps: ChecklistStep[];
    /** Members answered so far, until `three_comments` is done. */
    commented_members: number | null;
    /** The welcome post to answer, until that step is done. */
    welcome_post: string | null;
    /** Null after the first seven days. */
    week_one: { points: number; day: number; ends_at: string } | null;
    /** The closed week whose results this member has not seen (a Monday). */
    ceremony: string | null;
}

/** `game_board(period, group, limit)` */
export interface BoardRow {
    user_id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    points: number;
    rank: number;
    /** Place on the same board at 00:00 today, New York time; null when not on it yet. */
    previous_rank: number | null;
    /** Last week's badge; always null on a league board. */
    badge: 'gold' | 'silver' | 'bronze' | null;
    is_me: boolean;
}

/** The private Realtime topic that says "read the board again", and nothing else. */
export const BOARD_TOPIC = 'leaderboard';
export const WEEK_ONE_GOAL = 50;

/** Streak bonus for a post on a given streak day (day 1 = 0, day 4 = 3), per Dylan's rule 7. */
export function streakBonus(consecutiveDaysBeforeToday: number): number {
    return Math.max(0, Math.floor(consecutiveDaysBeforeToday));
}
