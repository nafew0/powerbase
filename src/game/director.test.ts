import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HOLD_MS, RewardDirector } from './director';
import type { RewardEvent } from './types';

const points = (n: number): RewardEvent => ({ tier: 1, points: n, counted: true });
const badge = (title: string): RewardEvent => ({ tier: 4, badge: 'star', title });

let typing = false;
let played: RewardEvent[];
let joined: number[];
let director: RewardDirector;

beforeEach(() => {
    vi.useFakeTimers();
    typing = false;
    played = [];
    joined = [];
    director = new RewardDirector({ play: event => played.push(event), join: n => joined.push(n), isTyping: () => typing });
});
afterEach(() => { director.stop(); vi.useRealTimers(); });

describe('reward director', () => {
    it('waits for the visuals, then plays what came in, small things first', () => {
        director.add([badge('Gold'), points(3)]);
        director.add([points(5)]);
        expect(played).toEqual([]);
        director.start();
        expect(played).toEqual([points(8)]);
        vi.advanceTimersByTime(HOLD_MS[1]);
        expect(played).toEqual([points(8), badge('Gold')]);
    });

    it('lets points within a second join the coins in the air', () => {
        director.start();
        director.add([points(3)]);
        vi.advanceTimersByTime(HOLD_MS[1] - 100);
        director.add([points(6)]);
        expect(played).toHaveLength(1);
        expect(joined).toEqual([6]);
        vi.advanceTimersByTime(200);
        director.add([points(3)]);
        expect(played).toHaveLength(2);
    });

    it('shows one full-screen moment at a time, and the next only after it is closed', () => {
        director.start();
        director.add([badge('A'), badge('B')]);
        vi.advanceTimersByTime(60_000);
        expect(played).toEqual([badge('A')]);
        director.closed();
        vi.advanceTimersByTime(1000);
        expect(played).toEqual([badge('A'), badge('B')]);
        director.closed();
        vi.advanceTimersByTime(60_000);
        expect(played).toHaveLength(2);
    });

    it('holds small rewards while a full-screen moment is open, then merges them', () => {
        director.start();
        director.add([badge('A')]);
        director.add([points(3)]);
        director.add([points(3)]);
        expect(played).toHaveLength(1);
        director.closed();
        vi.advanceTimersByTime(1000);
        expect(played[1]).toEqual(points(6));
    });

    it('does not open over someone who is typing', () => {
        typing = true;
        director.start();
        director.add([points(3), badge('A')]);
        vi.advanceTimersByTime(5000);
        expect(played).toEqual([points(3)]);
        typing = false;
        vi.advanceTimersByTime(1000);
        expect(played).toHaveLength(2);
    });

    it('plays nothing twice when it is stopped and started again', () => {
        director.start();
        director.add([points(3)]);
        director.stop();
        director.start();
        vi.advanceTimersByTime(5000);
        expect(played).toEqual([points(3)]);
    });
});
