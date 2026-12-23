// Copied from src/features/me/history.ts by scripts/sync-game.mjs. Change it there.
import type { Tables } from './tables.ts';
import { easternDate } from './format.ts';

export type Activity = Tables<'point_activities'>;
export type LineKind = 'post' | 'comment' | 'streak' | 'bonus' | 'team' | 'back' | 'restored' | 'other';
export interface HistoryLine { title: string; note?: string; kind: LineKind }

/** One row of the point history in plain words. A reversal says what happened, not "penalty". */
export function historyLine({ action_type, description, points }: Pick<Activity, 'action_type' | 'description' | 'points'>): HistoryLine {
    const text = description?.trim() || '';
    switch (action_type) {
        case 'post_created': return { title: text || 'Wrote a post', kind: 'post' };
        case 'comment_created': return { title: text || 'Wrote a comment', kind: 'comment' };
        case 'streak_bonus': return { title: text || 'Streak bonus', note: 'Streak bonus', kind: 'streak' };
        case 'first_comment_bonus': return { title: text || 'Your first comment', note: 'Once, on top of the 3', kind: 'bonus' };
        case 'manual_adjustment': return { title: points > 0 ? 'Added by the team' : 'Corrected by the team', note: text || undefined, kind: 'team' };
        case 'points_reversed': return { title: text || 'Points went back', note: 'These points went back', kind: 'back' };
        case 'points_restored': return { title: text.replace(/^Restored: /, '') || 'Points came back', note: 'These points came back', kind: 'restored' };
        default: return { title: text || 'Points', kind: 'other' };
    }
}

/** Rows by New York day, newest first, each with what the day added up to. */
export function byDay(rows: Activity[], now = new Date()): Array<{ day: string; label: string; total: number; rows: Activity[] }> {
    const today = easternDate(now);
    const yesterday = easternDate(new Date(now.getTime() - 86_400_000));
    const days: Array<{ day: string; label: string; total: number; rows: Activity[] }> = [];
    for (const row of rows) {
        const day = easternDate(row.created_at ?? now);
        let group = days[days.length - 1];
        if (group?.day !== day) {
            group = { day, label: day === today ? 'Today' : day === yesterday ? 'Yesterday' : day, total: 0, rows: [] };
            days.push(group);
        }
        group.rows.push(row);
        group.total += row.points;
    }
    return days;
}

/** Fresh rows in front of the ones already shown. */
export function mergeRows(shown: Activity[], fresh: Activity[]): Activity[] {
    const ids = new Set(fresh.map(row => row.id));
    return [...fresh, ...shown.filter(row => !ids.has(row.id))];
}
