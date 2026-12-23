// Copied from src/game/copy.ts by scripts/sync-game.mjs. Change it there.
import type { AchievementKey, ChecklistStep } from './contract.ts';
import type { BadgeKind } from '@/ui/Badge';

// Words for every reward the engine can send (docs/REWARD_CONTRACT.md),
// in the voice of docs/DESIGN.md §9: short, warm, exact.

export const ACHIEVEMENT_COPY: Record<AchievementKey, { title: string; detail: string; badge: BadgeKind }> = {
    first_post: { title: 'First post', detail: 'Post again tomorrow to start a streak.', badge: 'star' },
    first_comment: { title: 'First comment', detail: '+5 bonus points for joining the conversation.', badge: 'star' },
    first_saved_contact: { title: 'First contact saved', detail: 'Your PowerBase contact book has begun.', badge: 'star' },
    full_profile_unlocked: { title: 'Full profile unlocked', detail: 'Add your photos, more areas and your social links.', badge: 'star' },
    checklist_complete: { title: 'Welcome checklist complete', detail: 'You know your way around. Now go win the week.', badge: 'star' },
    week_one_target: { title: 'Week-one target hit', detail: '50 points in your first week. That is a real start.', badge: 'star' },
    streak_7: { title: '7-day streak', detail: 'A full week of posting, every single day.', badge: 'streak' },
    streak_14: { title: '14-day streak', detail: 'Two weeks without missing a day.', badge: 'streak' },
    streak_30: { title: '30-day streak', detail: 'A month of showing up. Legendary.', badge: 'streak' },
    weekly_gold: { title: 'Gold badge', detail: 'You won the week.', badge: 'gold' },
    weekly_silver: { title: 'Silver badge', detail: 'You finished the week in the top five.', badge: 'silver' },
    weekly_bronze: { title: 'Bronze badge', detail: 'You earned 50 points or more in one week.', badge: 'bronze' },
};

/** Said when a step is done. The open steps have their own words in features/checklist. */
export const CHECKLIST_COPY: Record<ChecklistStep, string> = {
    welcome_post_comment: 'Said hello on the welcome post',
    basic_listing: 'Basic listing done',
    intro_post: 'Introduced yourself',
    three_comments: 'Commented on three members’ posts',
    first_saved_contact: 'Saved your first contact',
    read_rules: 'Read the community rules',
};

const DAY = { month: 'short', day: 'numeric', timeZone: 'UTC' } as const;

/** "Dec 14 – 20" or "Dec 28 – Jan 3" for the week that starts on this Monday (YYYY-MM-DD). */
export function weekLabel(monday: string): string {
    const start = new Date(`${monday}T00:00:00Z`);
    const end = new Date(start.getTime() + 6 * 86_400_000);
    const last = start.getUTCMonth() === end.getUTCMonth() ? String(end.getUTCDate()) : end.toLocaleDateString('en-US', DAY);
    return `${start.toLocaleDateString('en-US', DAY)} – ${last}`;
}
