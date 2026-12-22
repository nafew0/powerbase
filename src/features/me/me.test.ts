import { describe, expect, it } from 'vitest';
import { doneCount, openStep } from '@/features/checklist/steps';
import { CHECKLIST_STEPS } from '@/game/contract';
import { shelf } from './badges';
import { byDay, historyLine, mergeRows, type Activity } from './history';
import { nextStreakBadge, streakText } from './streak';

const activity = (id: string, created_at: string, points = 3) =>
    ({ id, created_at, points, action_type: 'comment_created', description: 'Commented in SFLBL' }) as Activity;

describe('point history', () => {
    it('explains every kind of row, and a reversal without blame', () => {
        expect(historyLine({ action_type: 'streak_bonus', description: 'Day 4 streak', points: 3 })).toEqual({ title: 'Day 4 streak', note: 'Streak bonus', kind: 'streak' });
        expect(historyLine({ action_type: 'points_reversed', description: 'You deleted this post', points: -5 })).toEqual({ title: 'You deleted this post', note: 'These points went back', kind: 'back' });
        expect(historyLine({ action_type: 'points_restored', description: 'Restored: Posted in SFLBL', points: 5 }).title).toBe('Posted in SFLBL');
        expect(historyLine({ action_type: 'manual_adjustment', description: 'Helped at the meetup', points: 5 })).toMatchObject({ title: 'Added by the team', note: 'Helped at the meetup' });
    });

    it('groups rows by the New York day', () => {
        const days = byDay([activity('c', '2026-12-23T04:30:00Z'), activity('b', '2026-12-22T15:00:00Z', 5), activity('a', '2026-12-22T04:30:00Z')], new Date('2026-12-23T04:40:00Z'));
        expect(days.map(day => [day.label, day.total])).toEqual([['Today', 8], ['Yesterday', 3]]);
    });

    it('adds new rows on top without doubling old ones', () => {
        const [a, b, c] = ['a', 'b', 'c'].map(id => activity(id, '2026-12-22T15:00:00Z'));
        expect(mergeRows([b, a], [c, b]).map(row => row.id)).toEqual(['c', 'b', 'a']);
    });
});

describe('streak words', () => {
    it('names the exact points at stake and never scolds', () => {
        expect(streakText({ current: 9, longest: 9, posted_today: false })).toBe('Post today for day 10: +14 points.');
        expect(streakText({ current: 10, longest: 10, posted_today: true })).toBe('Today counts. Post again tomorrow for +15.');
        expect(streakText({ current: 0, longest: 10, posted_today: false })).toBe('New streak starts with your next post.');
        expect(nextStreakBadge(6)?.text).toBe('1 day to the 7-day badge');
        expect(nextStreakBadge(30)).toBeNull();
    });
});

describe('badge shelf', () => {
    const won = (key: string, period_start: string | null = null) => ({ key, period_start, created_at: '2026-12-22T10:00:00Z' });
    it('counts repeats, shows the latest, and offers only badges that can still be won', () => {
        const items = shelf([won('weekly_gold', '2026-12-07'), won('weekly_gold', '2026-12-14'), won('streak_7')], false);
        expect(items[0]).toMatchObject({ key: 'weekly_gold', count: 2, latest: { period_start: '2026-12-14' } });
        expect(items.filter(item => !item.latest).map(item => item.key)).toEqual(['checklist_complete', 'streak_14', 'weekly_bronze']);
        expect(shelf([], true)[0].key).toBe('week_one_target');
    });
});

describe('checklist', () => {
    it('sends every step somewhere it can be done', () => {
        const game = { welcome_post: 'p1', commented_members: 2 };
        expect(CHECKLIST_STEPS.map(step => openStep(step, game).to)).toEqual(['/post/p1', '/profile?edit=listing', '/?compose=1', '/', '/directory', '/library/rules']);
        expect(openStep('three_comments', game).hint).toContain('2 of 3');
        expect(doneCount({ steps: ['intro_post', 'read_rules'] })).toBe(2);
    });
});
