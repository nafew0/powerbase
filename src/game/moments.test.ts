import { describe, expect, it } from 'vitest';
import type { WaitingReward, WeeklyResultRow } from './contract';
import { weekLabel } from './copy';
import { enqueue, toCeremony, toEvents, withCeremony } from './moments';
import type { RewardEvent } from './types';

const reward = (kind: WaitingReward['kind'], key: string, extra: Partial<WaitingReward> = {}): WaitingReward =>
    ({ kind, key, points: 0, details: {}, age: 1, ...extra });
const tiers = (events: RewardEvent[]) => events.map(event => event.tier);

describe('one claim is one moment', () => {
    it('adds all points together', () => {
        const events = toEvents([reward('points', 'comment_created', { points: 3 }), reward('points', 'first_comment_bonus', { points: 5 })], 0);
        expect(events).toEqual([{ tier: 1, points: 8, counted: true }]);
    });

    it('says what the post of the day was worth next to the streak', () => {
        const events = toEvents([
            reward('points', 'post_created', { points: 5 }), reward('points', 'streak_bonus', { points: 9 }),
            reward('points', 'comment_created', { points: 3 }), reward('streak', 'streak', { details: { day: 10 } }),
        ], 4);
        expect(events).toEqual([{ tier: 1, points: 17, counted: true }, { tier: 2, streakDay: 10, points: 14 }]);
    });

    it('plays a first post as coins, flame and one milestone card', () => {
        const events = toEvents([
            reward('step', 'intro_post'), reward('points', 'post_created', { points: 5 }),
            reward('streak', 'streak', { details: { day: 1 } }), reward('achievement', 'first_post'),
        ], 2);
        expect(tiers(events)).toEqual([1, 2, 3]);
        expect(events[2]).toMatchObject({ title: 'First post', detail: 'Welcome checklist, 2 of 6', icon: 'tick', more: undefined });
    });

    it('puts several milestones on one card and several badges on one screen', () => {
        const events = toEvents([
            reward('step', 'read_rules'), reward('step', 'three_comments'), reward('milestone', 'A provider is interested', { details: { detail: 'Arif can help' } }),
            reward('achievement', 'checklist_complete'), reward('achievement', 'streak_30'), reward('achievement', 'week_one_target'),
        ], 6);
        expect(tiers(events)).toEqual([3, 4]);
        expect(events[0]).toMatchObject({ title: 'A provider is interested', detail: 'Arif can help', more: [{ icon: 'tick' }, { title: 'Read the community rules' }] });
        expect(events[1]).toMatchObject({ title: '30-day streak', also: [{ title: 'Welcome checklist complete' }, { title: 'Week-one target hit' }] });
    });

    it('gives the exact place, points and week of a weekly badge', () => {
        const [event] = toEvents([reward('achievement', 'weekly_silver', { details: { rank: 2, points: 36, week: '2026-12-14' } })], 0);
        expect(event).toMatchObject({ tier: 4, badge: 'silver', detail: 'You finished #2 with 36 points, Dec 14 – 20.' });
    });

    it('counts a badge that came more than once', () => {
        const silver = (week: string) => reward('achievement', 'weekly_silver', { details: { rank: 3, points: 40, week }, age: 90_000 });
        const [event] = toEvents([silver('2026-11-30'), reward('achievement', 'weekly_gold'), silver('2026-12-07')], 0);
        expect(event).toMatchObject({ badge: 'gold', also: [{ badge: 'silver', title: 'Silver badge ×2' }] });
    });

    it('marks a moment as missed only when all of it is old', () => {
        expect(toEvents([reward('achievement', 'full_profile_unlocked', { age: 4000 })], 0)[0]).toMatchObject({ away: true });
        expect(toEvents([reward('achievement', 'full_profile_unlocked', { age: 4000 }), reward('step', 'read_rules')], 1)[0]).toMatchObject({ away: false });
    });

    it('ignores keys it does not know, so a newer database cannot break an old tab', () => {
        expect(toEvents([reward('achievement', 'something_new'), reward('step', 'another')], 0)).toEqual([]);
        expect(toEvents([], 0)).toEqual([]);
    });
});

describe('the waiting line', () => {
    const badge = (title: string): RewardEvent => ({ tier: 4, badge: 'star', title });
    const week: RewardEvent = { tier: 5, weekLabel: 'Dec 14 – 20', podium: [] };

    it('merges points and keeps them before full-screen moments', () => {
        const line = enqueue(enqueue([badge('A')], [{ tier: 1, points: 3, counted: true }]), [badge('B'), { tier: 1, points: 6, counted: true }]);
        expect(line).toEqual([{ tier: 1, points: 9, counted: true }, badge('A'), badge('B')]);
    });

    it('keeps the longer streak and collects milestones', () => {
        const line = enqueue([{ tier: 3, title: 'One' }, { tier: 2, streakDay: 4 }], [{ tier: 2, streakDay: 5 }, { tier: 3, title: 'Two', more: [{ title: 'Three' }] }]);
        expect(line).toEqual([
            { tier: 2, streakDay: 5 },
            { tier: 3, title: 'One', more: [{ title: 'Two', detail: undefined, icon: undefined }, { title: 'Three' }], away: undefined },
        ]);
    });

    it('never holds the same ceremony twice', () => {
        expect(enqueue([week], [week])).toEqual([week]);
    });

    it('does not mix points that are already in the total with ones that are not', () => {
        expect(enqueue([{ tier: 1, points: 3, counted: true }], [{ tier: 1, points: 5 }])).toHaveLength(2);
    });

    it('shows the podium before the badge it leads to', () => {
        expect(tiers(withCeremony([{ tier: 1, points: 3 }, badge('Gold')], week))).toEqual([1, 5, 4]);
        expect(tiers(withCeremony([{ tier: 1, points: 3 }], week))).toEqual([1, 5]);
        expect(tiers(withCeremony([badge('Gold')], null))).toEqual([4]);
    });
});

describe('the Monday ceremony', () => {
    const row = (rank: number, is_me = false): WeeklyResultRow => ({
        week: '2026-12-14', user_id: `u${rank}`, display_name: `Member ${rank}`, avatar_url: null, points: 100 - rank, rank, badge: rank === 1 ? 'gold' : rank <= 5 ? 'silver' : null, is_me,
    });

    it('has five places and the member’s own', () => {
        const event = toCeremony([1, 2, 3, 4, 5].map(n => row(n)).concat(row(9, true)), true);
        expect(event?.podium).toHaveLength(5);
        expect(event).toMatchObject({ weekLabel: 'Dec 14 – 20', me: { rank: 9, points: 91, badge: undefined }, satOut: false });
    });

    it('is kind to a member without points, says nothing of the sort to the team, and skips an empty week', () => {
        expect(toCeremony([row(1)], true)).toMatchObject({ me: undefined, satOut: true });
        expect(toCeremony([row(1)], false)).toMatchObject({ me: undefined, satOut: false });
        expect(toCeremony([], true)).toBeNull();
    });

    it('names a week that crosses a month or a year', () => {
        expect(weekLabel('2026-12-28')).toBe('Dec 28 – Jan 3');
    });
});
