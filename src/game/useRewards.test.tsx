import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { rpc, listeners, playRewards, setGame, sync } = vi.hoisted(() => ({
    rpc: vi.fn(),
    listeners: [] as Array<(message?: unknown) => void>,
    playRewards: vi.fn(),
    setGame: vi.fn(),
    sync: { current: null as (() => void) | null },
}));
vi.mock('@/services/supabase', () => {
    const channel = { on: (_type: string, _filter: unknown, call: (message?: unknown) => void) => { listeners.push(call); return channel; }, subscribe: () => channel };
    return { supabase: { rpc, channel: () => channel, removeChannel: vi.fn() } };
});
vi.mock('./RewardProvider', () => {
    const value = { playRewards, setGame, registerSync: (call: (() => void) | null) => { sync.current = call; } };
    return { useRewardContext: () => value };
});

import { useRewards } from './useRewards';

const game = { total: 20, this_week: 8, waiting: 0, competes: true, steps: ['intro_post'], ceremony: null as string | null };
const row = { week: '2026-12-14', user_id: 'a', display_name: 'Maya Reyes', avatar_url: null, points: 78, rank: 1, badge: 'gold', is_me: true };
let inbox: unknown[];
let ceremony: string | null;
let visible: DocumentVisibilityState;

function Screen() {
    useRewards('member');
    return null;
}
const calls = (name: string) => rpc.mock.calls.filter(call => call[0] === name).length;
const later = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const played = () => playRewards.mock.calls.flatMap(call => call[0]);

beforeEach(() => {
    vi.useFakeTimers();
    listeners.length = 0;
    inbox = [];
    ceremony = null;
    visible = 'visible';
    vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visible);
    // The database hands out each reward once.
    rpc.mockImplementation(async (name: string) => {
        if (name === 'my_game') return { data: { ...game, waiting: 3, ceremony }, error: null };
        if (name === 'claim_rewards') return { data: { ...game, ceremony, rewards: inbox.splice(0) }, error: null };
        if (name === 'weekly_results') return { data: [row], error: null };
        const first = ceremony !== null;
        ceremony = null;
        return { data: first, error: null };
    });
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.restoreAllMocks(); vi.clearAllMocks(); });

const points = (n: number) => ({ kind: 'points', key: 'comment_created', points: n, details: {}, age: 0 });

describe('useRewards', () => {
    it('shows the numbers at once and plays what waited after the page has settled', async () => {
        inbox = [points(3)];
        render(<Screen />);
        await later(0);
        expect(setGame).toHaveBeenLastCalledWith(expect.objectContaining({ waiting: 3 }));
        expect(calls('claim_rewards')).toBe(0);
        await later(1500);
        expect(played()).toEqual([{ tier: 1, points: 3, counted: true }]);
        await later(5000);
        expect(calls('claim_rewards')).toBe(1);
    });

    it('takes several rows that arrive together in one go', async () => {
        render(<Screen />);
        await later(1500);
        inbox = [points(3), points(5)];
        act(() => listeners.forEach(call => call()));
        await later(1000);
        expect(calls('claim_rewards')).toBe(2);
        expect(played()).toEqual([{ tier: 1, points: 8, counted: true }]);
    });

    it('looks again when Realtime starts to listen, for what happened just before', async () => {
        render(<Screen />);
        await later(1500);
        inbox = [points(3)];
        act(() => listeners.forEach(call => call({ extension: 'system', status: 'ok' })));
        await later(1000);
        inbox.push(points(5));
        act(() => listeners[listeners.length - 1]({ extension: 'postgres_changes', status: 'ok' }));
        await later(1000);
        expect(played()).toEqual([{ tier: 1, points: 3, counted: true }, { tier: 1, points: 5, counted: true }]);
    });

    it('takes nothing while the tab is hidden, and plays it when the member comes back', async () => {
        render(<Screen />);
        await later(1500);
        visible = 'hidden';
        inbox = [points(3)];
        act(() => listeners[0]());
        await later(5000);
        expect(calls('claim_rewards')).toBe(1);
        visible = 'visible';
        act(() => { document.dispatchEvent(new Event('visibilitychange')); });
        await later(1000);
        expect(played()).toEqual([{ tier: 1, points: 3, counted: true }]);
    });

    it('plays the ceremony on the first screen only', async () => {
        ceremony = '2026-12-14';
        render(<><Screen /><Screen /></>);
        await later(3000);
        expect(played().filter(event => event.tier === 5)).toHaveLength(1);
    });

    it('looks for rewards even when no Realtime message arrives, and tries again after an error', async () => {
        render(<Screen />);
        await later(1500);
        inbox = [points(3)];
        rpc.mockImplementationOnce(async () => ({ data: null, error: new Error('offline') }));
        act(() => sync.current?.());
        await later(1000);
        expect(played()).toEqual([]);
        act(() => { window.dispatchEvent(new Event('online')); });
        await later(1000);
        expect(played()).toHaveLength(1);
    });
});
