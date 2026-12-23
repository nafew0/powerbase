import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { readBoard, type Period } from '@/api/game';
import { supabase } from '@/api/client';
import { rankMoves } from '@/game/shared/board';
import { BOARD_TOPIC, type BoardRow } from '@/game/shared/contract';

// The database sends one empty message after any change in points, and every
// open board then reads itself again. The web's rules, for a phone.
const listeners = new Set<() => void>();
let channel: RealtimeChannel | null = null;
let closing: ReturnType<typeof setTimeout> | undefined;

function onBoardChange(listener: () => void): () => void {
    listeners.add(listener);
    clearTimeout(closing);
    if (!channel) {
        const tell = () => listeners.forEach(call => call());
        channel = supabase.channel(BOARD_TOPIC, { config: { private: true } }).on('broadcast', { event: 'changed' }, tell);
        const opened = channel;
        void supabase.realtime.setAuth().then(() => { if (channel === opened) opened.subscribe(status => { if (status === 'SUBSCRIBED') tell(); }); });
    }
    return () => {
        listeners.delete(listener);
        clearTimeout(closing);
        closing = setTimeout(() => { if (!listeners.size && channel) { void supabase.removeChannel(channel); channel = null; } }, 3000);
    };
}

const GATHER_MS = 400; // a post writes several rows
const REST_MS = 2500; // a busy minute still reads the board at most this often
const ARROW_MS = 5000;
const lastRead = new Map<string, BoardRow[]>();
/** Another member on this phone must not see the last one's place. */
export const forgetBoards = () => lastRead.clear();

/** One board, live. `moves` holds who changed place in the last five seconds. */
export function useBoard(period: Period, group?: string) {
    const key = `${period}:${group ?? ''}`;
    const [state, setState] = useState<{ key: string; rows: BoardRow[] } | null>(null);
    const [failed, setFailed] = useState(false);
    const [moves, setMoves] = useState<Map<string, number>>(new Map());
    const readNow = useRef<() => Promise<void>>(async () => undefined);
    useEffect(() => {
        let active = true;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let arrows: ReturnType<typeof setTimeout> | undefined;
        let readAt = 0;
        let stale = false;
        let shown: BoardRow[] | undefined;
        const read = async () => {
            timer = undefined;
            if (AppState.currentState !== 'active') { stale = true; return; }
            stale = false;
            readAt = Date.now();
            try {
                const rows = await readBoard(period, group);
                if (!active) return;
                const moved = rankMoves(shown, rows);
                shown = rows;
                lastRead.set(key, rows);
                setState({ key, rows });
                setFailed(false);
                if (moved.size) { setMoves(moved); clearTimeout(arrows); arrows = setTimeout(() => setMoves(new Map()), ARROW_MS); }
            } catch { if (active && !shown) setFailed(true); }
        };
        const soon = () => { timer ??= setTimeout(() => void read(), Math.max(GATHER_MS + Math.random() * 400, readAt + REST_MS - Date.now())); };
        setMoves(new Map());
        setFailed(false);
        readNow.current = read;
        void read();
        const stop = onBoardChange(soon);
        const listener = AppState.addEventListener('change', next => { if (next === 'active' && (stale || Date.now() - readAt > 60_000)) soon(); });
        return () => { active = false; clearTimeout(timer); clearTimeout(arrows); stop(); listener.remove(); };
    }, [group, key, period]);
    const reload = useCallback(() => readNow.current(), []);
    return { rows: state?.key === key ? state.rows : lastRead.get(key) ?? null, moves, failed, reload };
}
