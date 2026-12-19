import type { AchievementKey, ChecklistStep } from './contract';
import type { BadgeKind } from '@/ui/Badge';

// Words for every reward the engine can send (docs/REWARD_CONTRACT.md),
// in the voice of docs/DESIGN.md §9: short, warm, exact.

export const ACHIEVEMENT_COPY: Record<AchievementKey, { title: string; detail: string; badge: BadgeKind }> = {
    first_post: { title: 'First post', detail: 'You are on the board. Keep it going tomorrow to start a streak.', badge: 'star' },
    first_comment: { title: 'First comment', detail: '+5 bonus points for joining the conversation.', badge: 'star' },
    first_saved_contact: { title: 'First contact saved', detail: 'Your PowerBase contact book has begun.', badge: 'star' },
    full_profile_unlocked: { title: 'Full profile unlocked', detail: 'Add your photos, more areas and your social links.', badge: 'star' },
    checklist_complete: { title: 'Welcome checklist complete', detail: 'You know your way around. Now go win the week.', badge: 'star' },
    week_one_target: { title: 'Week-one target hit', detail: '50 points in your first week. That is a real start.', badge: 'bronze' },
    streak_7: { title: '7-day streak', detail: 'A full week of posting, every single day.', badge: 'streak' },
    streak_14: { title: '14-day streak', detail: 'Two weeks without missing a day.', badge: 'streak' },
    streak_30: { title: '30-day streak', detail: 'A month of showing up. Legendary.', badge: 'streak' },
    weekly_gold: { title: 'Gold: #1 this week', detail: 'You topped the whole leaderboard.', badge: 'gold' },
    weekly_silver: { title: 'Silver: top five this week', detail: 'You finished in the top five.', badge: 'silver' },
    weekly_bronze: { title: 'Bronze this week', detail: 'You hit 50 points this week.', badge: 'bronze' },
};

export const CHECKLIST_COPY: Record<ChecklistStep, string> = {
    welcome_post_comment: 'Commented on the welcome post',
    basic_listing: 'Basic listing done',
    intro_post: 'Introduced yourself',
    three_comments: 'Commented on three posts',
    first_saved_contact: 'Saved your first contact',
    read_rules: 'Read the community rules',
};
