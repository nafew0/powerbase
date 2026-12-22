import { describe, expect, it } from 'vitest';
import { METRICS, duration, onGoal, reading, type Week } from './metrics';

const week = (values: Partial<Week>): Week => ({
    week: '2026-12-14', running: false, members: 0, requests: 0, answered: 0, asked: 0, connected: 0, finished: 0, returned: 0, admin_minutes: null, ...values,
});
const metric = (key: string) => METRICS.find(item => item.key === key)!;

describe('weekly numbers', () => {
    it('reads the newest finished week with something to count', () => {
        const weeks = [week({ week: '2026-11-30', requests: 4, answered: 3 }), week({ week: '2026-12-07' }), week({ week: '2026-12-14', running: true, requests: 1 })];
        expect(reading(metric('answered'), weeks)).toMatchObject({ value: 75, good: true, latest: false, week: { week: '2026-11-30' } });
    });
    it('has no reading without data, and none from the running week', () => {
        expect(reading(metric('answered'), [week({}), week({ running: true, requests: 2, answered: 2 })])).toBeNull();
        expect(reading(metric('admin'), [week({})])).toBeNull();
    });
    it('counts the last four weeks that have data', () => {
        const shares = [0, 9, 9, 1, 7].map(answered => week({ requests: 10, answered }));
        expect(reading(metric('answered'), [shares[0], shares[1], week({}), ...shares.slice(2)])).toMatchObject({ value: 70, goodWeeks: 3, countedWeeks: 4 });
    });
    it('treats admin time the other way round: under three hours', () => {
        expect(onGoal(metric('admin'), 179)).toBe(true);
        expect(onGoal(metric('admin'), 180)).toBe(false);
        expect(onGoal(metric('members'), 100)).toBe(true);
    });
    it('writes plain sentences', () => {
        expect(metric('members').sentence(week({ members: 9 }))).toBe('PowerBase had 9 approved members. 91 more and you reach 100.');
        expect(metric('answered').sentence(week({ requests: 1, answered: 1 }))).toBe('1 of 1 request had at least one interested member within 48 hours.');
        expect(metric('returned').sentence(week({ finished: 5, returned: 2 }))).toBe('5 new members finished the second week, and 2 of them opened PowerBase during it.');
        expect(metric('returned').sentence(week({ finished: 1, returned: 1 }))).toBe('1 new member finished the second week, and they opened PowerBase during it.');
        expect(duration(75)).toBe('1 h 15 min');
        expect(duration(120)).toBe('2 h');
        expect(duration(8)).toBe('8 min');
    });
});
