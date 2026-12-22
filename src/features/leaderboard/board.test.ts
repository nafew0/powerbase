import { describe, expect, it, vi } from 'vitest';
import type { BoardRow } from '@/game/contract';

vi.mock('@/services/supabase', () => ({ supabase: {} }));
import { nextPlace, rankMoves, timeLeft } from './board';

const row = (user_id: string, rank: number, points: number, is_me = false): BoardRow =>
    ({ user_id, username: user_id, display_name: user_id, avatar_url: null, points, rank, previous_rank: null, badge: null, is_me });

describe('live board', () => {
    it('knows who moved, how far and which way', () => {
        const before = [row('a', 1, 9), row('b', 2, 8), row('c', 3, 5)];
        const after = [row('c', 1, 10), row('a', 2, 9), row('b', 3, 8), row('d', 4, 3)];
        expect([...rankMoves(before, after)]).toEqual([['c', 2], ['a', -1], ['b', -1]]);
        expect(rankMoves(undefined, after).size).toBe(0);
    });

    it('counts a newcomer who enters above others as a climb', () => {
        expect(rankMoves([row('a', 1, 9)], [row('n', 1, 12), row('a', 2, 9)]).get('n')).toBe(1);
    });

    it('does not guess where a member far below a short board came from', () => {
        expect(rankMoves([row('a', 1, 9), row('b', 2, 8)], [row('a', 1, 9), row('b', 2, 8), row('me', 16, 3, true)]).size).toBe(0);
    });

    it('says what the next place takes: one more than a tie', () => {
        expect(nextPlace([row('a', 1, 9), row('b', 2, 8, true)])).toMatchObject({ ahead: { name: 'a', points: 2 } });
        expect(nextPlace([row('a', 1, 9, true), row('b', 2, 5)])).toMatchObject({ lead: 4 });
        // Only the top of the board and your own row are loaded: the one above is unknown.
        expect(nextPlace([row('a', 1, 90), row('b', 2, 80), row('z', 140, 3, true)])?.ahead).toBeUndefined();
        expect(nextPlace([row('a', 1, 9)])).toBeNull();
    });

    it('counts down to Monday in days, then hours', () => {
        const now = Date.parse('2026-12-23T00:00:00Z');
        expect(timeLeft('2026-12-28T05:00:00Z', now)).toBe('5 days left');
        expect(timeLeft('2026-12-24T01:00:00Z', now)).toBe('25 hours left');
        expect(timeLeft('2026-12-23T01:30:00Z', now)).toBe('1 hour left');
        expect(timeLeft('2026-12-22T00:00:00Z', now)).toBe('closing now');
    });
});
