import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { BOARD_TOPIC, type BoardRow } from '@/game/contract';
import { supabase } from '@/services/supabase';

export type Period = 'week' | 'all';

async function readBoard(period: Period, group: string | undefined, limit: number): Promise<BoardRow[]> {
    const { data, error } = await supabase.rpc('game_board', { p_period: period, p_group: group, p_limit: limit });
    if (error) throw error;
    return data as BoardRow[];
}

/* How a board knows that something changed ----------------------------------------------
   Members may not read each other's point rows, so there is nothing to subscribe to.
   The database sends one empty message on a private topic after any change in points,
   and every open board then reads itself again. One connection serves all boards. */

const listeners = new Set<() => void>();
let channel: RealtimeChannel | null = null;
let closing: ReturnType<typeof setTimeout> | undefined;

function onBoardChange(listener: () => void): () => void {
    listeners.add(listener);
    clearTimeout(closing);
    if (!channel) {
        const tell = () => listeners.forEach(call => call());
        let joined = false;
        channel = supabase.channel(BOARD_TOPIC, { config: { private: true } }).on('broadcast', { event: 'changed' }, tell);
        const opened = channel;
        void supabase.realtime.setAuth().then(() => {
            if (channel !== opened) return;
            opened.subscribe(status => {
                // After a reconnect, read what was missed.
                if (status === 'SUBSCRIBED') { if (joined) tell(); joined = true; }
            });
        });
    }
    return () => {
        listeners.delete(listener);
        // Going from Home to the leaderboard keeps the connection.
        clearTimeout(closing);
        closing = setTimeout(() => {
            if (listeners.size || !channel) return;
            void supabase.removeChannel(channel);
            channel = null;
        }, 3000);
    };
}

/** Places gained since the last read of the board; losses are negative. A newcomer above others counts as a gain. */
export function rankMoves(before: BoardRow[] | undefined, after: BoardRow[]): Map<string, number> {
    const moves = new Map<string, number>();
    if (!before) return moves;
    const old = new Map(before.map(row => [row.user_id, row.rank]));
    for (const row of after) {
        // The board may be cut at the top five, so below its end nothing is known.
        const was = old.get(row.user_id) ?? Math.max(row.rank, before.length + 1);
        if (was !== row.rank) moves.set(row.user_id, was - row.rank);
    }
    return moves;
}

/** What it takes to move up. Equal points go to whoever had them first, so it takes one more. */
export function nextPlace(rows: BoardRow[]): { me: BoardRow; ahead?: { name: string; points: number }; lead?: number } | null {
    const at = rows.findIndex(row => row.is_me);
    if (at < 0) return null;
    const me = rows[at];
    const above = rows[at - 1];
    if (above && above.rank === me.rank - 1) return { me, ahead: { name: above.display_name, points: above.points - me.points + 1 } };
    const below = rows[at + 1];
    return me.rank === 1 && below ? { me, lead: me.points - below.points } : { me };
}

/** "5 days left", "7 hours left" until the week closes. */
export function timeLeft(endsAt: string, now = Date.now()): string {
    const hours = Math.max(0, (new Date(endsAt).getTime() - now) / 3_600_000);
    if (hours < 1) return 'closing now';
    const [count, unit] = hours >= 48 ? [Math.floor(hours / 24), 'day'] : [Math.floor(hours), 'hour'];
    return `${count} ${unit}${count === 1 ? '' : 's'} left`;
}

const GATHER_MS = 400; // a post writes several rows
const REST_MS = 2500; // a busy minute still reads the board at most this often
const ARROW_MS = 5000; // docs/DESIGN.md §7.2
const lastRead = new Map<string, BoardRow[]>(); // shown at once when a board opens again

/** One board, live. `moves` holds the members who changed place in the last five seconds. */
export function useBoard(period: Period, group?: string, limit = 100) {
    const key = `${period}:${group ?? ''}:${limit}`;
    const [state, setState] = useState<{ key: string; rows: BoardRow[] } | null>(() => {
        const rows = lastRead.get(key);
        return rows ? { key, rows } : null;
    });
    const [failed, setFailed] = useState(false);
    const [moves, setMoves] = useState<Map<string, number>>(new Map());
    const reloadRef = useRef<() => void>(() => undefined);

    useEffect(() => {
        let active = true;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let arrows: ReturnType<typeof setTimeout> | undefined;
        let readAt = 0;
        let stale = false;
        let shown: BoardRow[] | undefined;

        const read = async () => {
            timer = undefined;
            if (document.visibilityState !== 'visible') { stale = true; return; }
            stale = false;
            readAt = Date.now();
            try {
                const rows = await readBoard(period, group, limit);
                if (!active) return;
                const moved = rankMoves(shown, rows);
                shown = rows;
                lastRead.set(key, rows);
                setState({ key, rows });
                setFailed(false);
                if (moved.size) {
                    setMoves(moved);
                    clearTimeout(arrows);
                    arrows = setTimeout(() => setMoves(new Map()), ARROW_MS);
                }
            } catch {
                if (active && !shown) setFailed(true); // rows on the screen stay there
            }
        };
        const soon = () => { timer ??= setTimeout(read, Math.max(GATHER_MS + Math.random() * 400, readAt + REST_MS - Date.now())); };
        const onVisible = () => { if (document.visibilityState === 'visible' && (stale || Date.now() - readAt > 60_000)) soon(); };

        setMoves(new Map());
        setFailed(false);
        reloadRef.current = () => { setFailed(false); void read(); };
        void read();
        const stop = onBoardChange(soon);
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            active = false;
            clearTimeout(timer);
            clearTimeout(arrows);
            stop();
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [key, period, group, limit]);

    const reload = useCallback(() => reloadRef.current(), []);
    return { rows: state?.key === key ? state.rows : lastRead.get(key) ?? null, moves, failed, reload };
}
