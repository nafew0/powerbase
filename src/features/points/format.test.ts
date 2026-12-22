import { expect, it } from 'vitest';
import { easternDate, easternTime, plural, signed } from './format';

it('shows times on the New York day the points count for', () => {
    expect(easternTime('2026-01-15T04:59:00Z')).toMatch(/^Jan 14, 11:59\sPM$/);
    expect(easternDate('2026-07-15T04:00:00Z')).toBe('Jul 15');
});

it('writes exact, signed numbers', () => {
    expect([signed(8), signed(-5), signed(0)]).toEqual(['+8', '−5', '0']);
    expect([plural(1, 'point'), plural(1200, 'point')]).toEqual(['1 point', '1,200 points']);
});
