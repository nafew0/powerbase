// Copied from src/features/me/streak.ts by scripts/sync-game.mjs. Change it there.
import type { GameState } from './contract.ts';
import { plural } from './format.ts';

const BADGE_DAYS = [7, 14, 30];

/** What to say about the streak today. Losing one is never a scolding (docs/DESIGN.md §7.1). */
export function streakText({ current, posted_today }: GameState['streak']): string {
    if (current === 0) return 'New streak starts with your next post.';
    if (posted_today) return `Today counts. Post again tomorrow for +${5 + current}.`;
    return `Post today for day ${current + 1}: +${5 + current} points.`;
}

/** The next streak badge and how far along it is; null after 30 days. */
export function nextStreakBadge(current: number): { days: number; value: number; text: string } | null {
    const days = BADGE_DAYS.find(goal => goal > current);
    if (!days) return null;
    return { days, value: current / days, text: `${plural(days - current, 'day')} to the ${days}-day badge` };
}
